import hashlib
import json
import os
import random
import re
import shutil
import time
import traceback
from dataclasses import dataclass, field

from . import ncmd
from .dav import Dav, normalize_etag

BLOCK = 4 * 1024 * 1024
CONFLICT_PATTERN = re.compile(r"_conflict-\d{8}-\d{6}|\(conflicted copy [^)]*\)")


@dataclass
class Result:
    name: str
    status: str = "pass"
    checks: list = field(default_factory=list)
    notes: list = field(default_factory=list)
    seconds: float = 0.0
    error: str = ""

    def failed(self):
        return [c for c in self.checks if not c["ok"]]


class Blocked(Exception):
    pass


class Context:
    def __init__(self, target, base_url, users, proxy, recorder, gate, workdir, artifacts):
        self.target = target
        self.base_url = base_url.rstrip("/")
        self.users = users
        self.proxy = proxy
        self.recorder = recorder
        self.gate = gate
        self.workdir = workdir
        self.artifacts = artifacts
        self.result = None
        self.scenario = ""
        self.runs = 0

    def dav(self, name="alice"):
        user, password = self.users[name]
        return Dav(self.base_url, user, password)

    def local(self, label):
        path = os.path.join(self.workdir, self.scenario, label)
        os.makedirs(path, exist_ok=True)
        return path

    def check(self, ok, message):
        self.result.checks.append({"ok": bool(ok), "message": message})
        return bool(ok)

    def equal(self, actual, expected, message):
        ok = actual == expected
        return self.check(ok, message if ok else f"{message}: expected {expected!r}, got {actual!r}")

    def note(self, message):
        self.result.notes.append(message)

    def sync(self, local, who="alice", remote="/", env=None, kill_when=None, extra=None, label=None, timeout=1800):
        user, password = self.users[who]
        arguments = list(extra or [])
        if remote not in ("", "/"):
            arguments += ["--path", remote]
        run = ncmd.run(local, self.base_url, user, password, self.proxy.server_address[1], self.recorder, self.gate, kill_when, env, arguments, timeout)
        self.runs += 1
        name = f"{self.scenario}-{label or self.runs}"
        trace = os.path.join(self.artifacts, "traces")
        os.makedirs(trace, exist_ok=True)
        with open(os.path.join(trace, name + ".jsonl"), "w", encoding="utf-8") as handle:
            for entry in run.entries:
                handle.write(json.dumps(entry, ensure_ascii=False) + "\n")
        with open(os.path.join(trace, name + ".log"), "w", encoding="utf-8") as handle:
            handle.write(run.output)
        self.note(f"sync {label or self.runs}: rc={run.returncode} {run.seconds:.1f}s requests={run.summary()}{' killed' if run.killed else ''}")
        return run


def write_file(path, size, seed):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    generator = random.Random(seed)
    with open(path, "wb") as handle:
        remaining = size
        while remaining > 0:
            block = min(BLOCK, remaining)
            handle.write(generator.randbytes(block))
            remaining -= block


def sha_file(path):
    digest = hashlib.sha256()
    with open(path, "rb") as handle:
        while True:
            block = handle.read(BLOCK)
            if not block:
                break
            digest.update(block)
    return digest.hexdigest()


def sha_bytes(data):
    return hashlib.sha256(data).hexdigest()


def is_journal(name):
    return name.startswith(".sync_") or name.startswith("._sync_")


def local_tree(root):
    result = {}
    for directory, dirs, files in os.walk(root):
        dirs[:] = [d for d in dirs if not is_journal(d)]
        relative = os.path.relpath(directory, root)
        for name in dirs:
            path = os.path.join(directory, name)
            key = "/" + (name if relative == "." else os.path.join(relative, name))
            result[key] = {"dir": True, "size": 0, "mtime": int(os.stat(path).st_mtime)}
        for name in files:
            if is_journal(name):
                continue
            path = os.path.join(directory, name)
            key = "/" + (name if relative == "." else os.path.join(relative, name))
            stat = os.stat(path)
            result[key] = {"dir": False, "size": stat.st_size, "mtime": int(stat.st_mtime), "path": path}
    return result


def compare(ctx, local, dav, remote_root="", label="", hashes=True, mtimes=True, journal=True, skip=None):
    skip = skip or (lambda path: False)
    remote_prefix = remote_root.rstrip("/")
    remote_tree = dav.tree(remote_root or "/")
    remote = {}
    for path, entry in remote_tree.items():
        key = path[len(remote_prefix):] if remote_prefix and path.startswith(remote_prefix) else path
        if not skip(key):
            remote[key] = entry
    local_entries = {k: v for k, v in local_tree(local).items() if not skip(k)}
    only_local = sorted(set(local_entries) - set(remote))
    only_remote = sorted(set(remote) - set(local_entries))
    ctx.check(not only_local, f"{label}: present locally but missing on server: {only_local[:5]}{'...' if len(only_local) > 5 else ''}")
    ctx.check(not only_remote, f"{label}: present on server but missing locally: {only_remote[:5]}{'...' if len(only_remote) > 5 else ''}")
    common = sorted(set(local_entries) & set(remote))
    type_bad = [p for p in common if local_entries[p]["dir"] != remote[p].is_dir]
    ctx.check(not type_bad, f"{label}: file/folder type differs: {type_bad[:5]}")
    size_bad = [p for p in common if not local_entries[p]["dir"] and not remote[p].is_dir and local_entries[p]["size"] != remote[p].size]
    ctx.check(not size_bad, f"{label}: size differs: {[(p, local_entries[p]['size'], remote[p].size) for p in size_bad[:5]]}")
    if hashes:
        bad = []
        for path in common:
            if local_entries[path]["dir"] or remote[path].is_dir or path in size_bad:
                continue
            remote_path = remote_prefix + path
            if local_entries[path]["size"] > 8 * 1024 * 1024:
                remote_hash = dav.sha256(remote_path)
            else:
                remote_hash = sha_bytes(dav.get(remote_path))
            if sha_file(local_entries[path]["path"]) != remote_hash:
                bad.append(path)
        ctx.check(not bad, f"{label}: content differs between client and server: {bad[:5]}")
    if mtimes:
        bad = [p for p in common if not local_entries[p]["dir"] and not remote[p].is_dir and abs(local_entries[p]["mtime"] - remote[p].mtime) > 1]
        ctx.check(not bad, f"{label}: mtime differs by more than 1s: {[(p, local_entries[p]['mtime'], remote[p].mtime) for p in bad[:3]]}")
    if journal:
        rows = ncmd.read_journal(local).rows
        etag_bad = []
        id_bad = []
        missing = []
        for path in common:
            row = rows.get(path.lstrip("/"))
            if row is None:
                missing.append(path)
                continue
            if normalize_etag(row["etag"]) != remote[path].etag:
                etag_bad.append((path, row["etag"], remote[path].etag))
            if row["fileid"] != remote[path].oc_id:
                id_bad.append((path, row["fileid"], remote[path].oc_id))
        ctx.check(not missing, f"{label}: client journal has no record for: {missing[:5]}")
        ctx.check(not etag_bad, f"{label}: client journal etag differs from server etag: {etag_bad[:3]}")
        ctx.check(not id_bad, f"{label}: client journal file id differs from server oc:id: {id_bad[:3]}")
    return local_entries, remote


def rmtree(path):
    shutil.rmtree(path, ignore_errors=True)


def clean_run(ctx, run, label):
    return ctx.equal(run.returncode, 0, f"{label}: nextcloudcmd exit code")


def execute(ctx, name, function):
    result = Result(name)
    ctx.result = result
    ctx.scenario = name
    ctx.runs = 0
    started = time.time()
    try:
        function(ctx)
        result.status = "fail" if result.failed() else "pass"
    except Blocked as reason:
        result.status = "blocked"
        result.error = str(reason)
    except Exception as error:
        result.status = "fail"
        result.error = "".join(traceback.format_exception(error))[-3000:]
    result.seconds = time.time() - started
    return result
