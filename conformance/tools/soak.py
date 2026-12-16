import argparse
import hashlib
import json
import os
import random
import shutil
import subprocess
import sys
import threading
import time

sys.path.insert(0, "/app")
from suite.dav import Dav, normalize_etag
from suite.ncmd import read_journal
from suite.core import is_journal
from suite import proxy as proxy_module

PROXY_PORT = 0
RECORDER = None
NAMES = ["plain", "with space", "ünï", "日本語", "emoji😀", "a#b", "100%", "x&y", "p+q"]


def sha(path):
    digest = hashlib.sha256()
    with open(path, "rb") as handle:
        for block in iter(lambda: handle.read(1 << 20), b""):
            digest.update(block)
    return digest.hexdigest()


class RetryDav(Dav):
    events = []

    def request(self, method, path, **kwargs):
        attempts = 12
        for attempt in range(attempts):
            try:
                response = super().request(method, path, **kwargs)
                if response.status_code >= 500:
                    RetryDav.events.append({"t": time.time(), "method": method, "path": path, "status": response.status_code, "via": "direct"})
                if response.status_code not in (500, 502, 503, 504) or attempt == attempts - 1:
                    return response
            except Exception as error:
                RetryDav.events.append({"t": time.time(), "method": method, "path": path, "status": repr(error)[:80], "via": "direct"})
                if attempt == attempts - 1:
                    raise
            time.sleep(5)


def is_conflict(name):
    return "(conflicted copy" in name or "_conflict-" in name


def local_files_all(root):
    found = []
    for directory, subdirs, names in os.walk(root):
        subdirs[:] = [d for d in subdirs if not is_journal(d)]
        for name in names:
            if is_conflict(name):
                found.append(os.path.relpath(os.path.join(directory, name), root))
    return found


def local_files(root):
    files = {}
    dirs = set()
    for directory, subdirs, names in os.walk(root):
        subdirs[:] = [d for d in subdirs if not is_journal(d)]
        for name in subdirs:
            dirs.add(os.path.relpath(os.path.join(directory, name), root))
        for name in names:
            if not is_journal(name) and not is_conflict(name):
                files[os.path.relpath(os.path.join(directory, name), root)] = os.path.join(directory, name)
    return files, dirs


class Client:
    def __init__(self, label, root, base, user, password, log):
        self.label = label
        self.root = root
        self.base = base
        self.user = user
        self.password = password
        self.log = log
        self.counter = 0
        self.rng = random.Random(label)
        self.syncs = 0
        self.failures = 0
        os.makedirs(root, exist_ok=True)

    def sync(self):
        env = dict(os.environ, HOME=f"/tmp/home-{self.label}", QT_QPA_PLATFORM="offscreen", LC_ALL="C.UTF-8", OWNCLOUD_CHUNK_SIZE="20000000", OWNCLOUD_TARGET_CHUNK_UPLOAD_DURATION="0")
        os.makedirs(env["HOME"], exist_ok=True)
        started = time.time()
        command = ["nextcloudcmd", "--non-interactive", "--user", self.user, "--password", self.password]
        base = self.base
        if PROXY_PORT:
            command += ["--httpproxy", f"http://127.0.0.1:{PROXY_PORT}"]
            base = base.replace("https://", "http://", 1)
        process = subprocess.run(command + [self.root, base], env=env, capture_output=True, text=True, errors="replace", timeout=1800)
        self.syncs += 1
        if process.returncode != 0:
            self.failures += 1
            self.log(f"{self.label} sync rc={process.returncode} after {time.time() - started:.1f}s: stdout={process.stdout[-300:].strip()!r} stderr={process.stderr[-900:].strip()!r}")
        return process.returncode

    def name(self, suffix=""):
        self.counter += 1
        return f"{self.label}{self.counter}-{self.rng.choice(NAMES)}{suffix}"

    def content(self):
        roll = self.rng.random()
        if roll < 0.05:
            size = 0
        elif roll < 0.65:
            size = self.rng.randint(1, 5000)
        elif roll < 0.965:
            size = self.rng.randint(100_000, 3_000_000)
        else:
            size = self.rng.randint(50_000_000, 70_000_000)
        return self.rng.randbytes(size)

    def mutate(self):
        files, dirs = local_files(self.root)
        dir_list = [""] + sorted(dirs)
        action = self.rng.choice(["create"] * 5 + ["modify"] * 3 + ["delete"] * 2 + ["mkdir", "rename", "move", "rmdir", "movedir"])
        try:
            if action == "create":
                target = os.path.join(self.root, self.rng.choice(dir_list), self.name(".dat"))
                os.makedirs(os.path.dirname(target), exist_ok=True)
                with open(target, "wb") as handle:
                    handle.write(self.content())
            elif action == "modify" and files:
                path = files[self.rng.choice(sorted(files))]
                with open(path, "wb") as handle:
                    handle.write(self.content())
                future = time.time() + self.rng.randint(1, 3600)
                os.utime(path, (future, future))
            elif action == "delete" and len(files) > 15:
                os.remove(files[self.rng.choice(sorted(files))])
            elif action == "mkdir":
                os.makedirs(os.path.join(self.root, self.rng.choice(dir_list), self.name()), exist_ok=True)
            elif action == "rename" and files:
                path = files[self.rng.choice(sorted(files))]
                os.rename(path, os.path.join(os.path.dirname(path), self.name(".ren")))
            elif action == "move" and files:
                path = files[self.rng.choice(sorted(files))]
                os.rename(path, os.path.join(self.root, self.rng.choice(dir_list), os.path.basename(path)))
            elif action == "rmdir" and len(dirs) > 4 and self.rng.random() < 0.3:
                shutil.rmtree(os.path.join(self.root, self.rng.choice(sorted(dirs))), ignore_errors=True)
            elif action == "movedir" and len(dirs) > 4:
                source = self.rng.choice(sorted(dirs))
                destination = self.rng.choice(dir_list)
                if not (destination + "/").startswith(source + "/") and os.path.exists(os.path.join(self.root, source)):
                    os.rename(os.path.join(self.root, source), os.path.join(self.root, destination, self.name()))
        except OSError:
            pass
        return action


class Third(threading.Thread):
    def __init__(self, base, user, password, work, log):
        super().__init__(daemon=True)
        self.log = log
        self.work = work
        self.rng = random.Random("rclone")
        self.stop_flag = threading.Event()
        self.ops = {}
        self.errors = 0
        self.env = dict(os.environ, RCLONE_CONFIG_NC_TYPE="webdav", RCLONE_CONFIG_NC_URL=f"{base}/remote.php/dav/files/{user}", RCLONE_CONFIG_NC_VENDOR="nextcloud", RCLONE_CONFIG_NC_USER=user, RCLONE_NO_CHECK_CERTIFICATE="true")
        self.env["RCLONE_CONFIG_NC_PASS"] = subprocess.run(["rclone", "obscure", password], capture_output=True, text=True).stdout.strip()
        os.makedirs(work, exist_ok=True)

    def rclone(self, *arguments):
        process = subprocess.run(["rclone", "--no-check-certificate", *arguments], env=self.env, capture_output=True, text=True, errors="replace", timeout=1200)
        if process.returncode != 0:
            self.errors += 1
            self.log(f"rclone {' '.join(arguments)[:120]} rc={process.returncode}: {process.stderr[-300:].strip()!r}")
        return process

    def listing(self):
        return [line for line in self.rclone("lsf", "-R", "--files-only", "nc:").stdout.splitlines() if line and "conflicted copy" not in line]

    def run(self):
        counter = 0
        while not self.stop_flag.wait(self.rng.randint(15, 60)):
            counter += 1
            action = self.rng.choice(["copy", "copy", "copy", "move", "delete", "mkdir", "copydir"])
            zone = self.rng.choice(["rclone-zone", "rclone-zone", "rclone-zone/deep/er", ""])
            try:
                if action == "copy":
                    size = self.rng.choice([0, 100, 5000, 400_000, 3_000_000, 55_000_000]) if self.rng.random() < 0.9 else 0
                    name = f"rc{counter}-{self.rng.choice(NAMES)}.dat"
                    path = os.path.join(self.work, name)
                    with open(path, "wb") as handle:
                        handle.write(self.rng.randbytes(size))
                    self.rclone("copyto", path, f"nc:{zone}/{name}".replace(":/", ":"))
                    os.remove(path)
                elif action == "copydir":
                    folder = os.path.join(self.work, f"dir{counter}")
                    os.makedirs(os.path.join(folder, "inner"), exist_ok=True)
                    for index in range(5):
                        with open(os.path.join(folder, "inner" if index % 2 else ".", f"f{index}-{self.rng.choice(NAMES)}.dat"), "wb") as handle:
                            handle.write(self.rng.randbytes(self.rng.randint(0, 20000)))
                    self.rclone("copy", folder, f"nc:{zone}/dir{counter}".replace(":/", ":"))
                    shutil.rmtree(folder, ignore_errors=True)
                else:
                    files = self.listing()
                    if len(files) < 10:
                        continue
                    target = self.rng.choice(files)
                    if action == "move":
                        self.rclone("moveto", f"nc:{target}", f"nc:rc-moved/{counter}-{os.path.basename(target)}")
                    elif action == "delete":
                        self.rclone("deletefile", f"nc:{target}")
                    elif action == "mkdir":
                        self.rclone("mkdir", f"nc:rc-dir{counter}")
                self.ops[action] = self.ops.get(action, 0) + 1
            except Exception as error:
                self.errors += 1
                self.log(f"rclone thread {action}: {error!r}")


def server_mutation(dav, rng, counter):
    tree = dav.tree("/")
    files = [p for p, e in tree.items() if not e.is_dir]
    action = rng.choice(["put", "put", "delete", "move", "mkcol"])
    try:
        if action == "put":
            dav.put(f"/srv{counter}-{rng.choice(NAMES)}.dat", rng.randbytes(rng.randint(0, 200_000)), mtime=time.time() + rng.randint(1, 100))
        elif action == "delete" and len(files) > 20:
            dav.delete(rng.choice(files))
        elif action == "move" and files:
            source = rng.choice(files)
            dav.move(source, f"/srvmv{counter}-{rng.choice(NAMES)}.dat")
        elif action == "mkcol":
            dav.mkcol(f"/srvdir{counter}")
    except Exception as error:
        return f"{action} failed: {error}"
    return action


def snapshot(clients, dav):
    result = {}
    for client in clients:
        files, dirs = local_files(client.root)
        result[client.label] = (sorted(dirs), {k: os.stat(v).st_size for k, v in files.items()})
    tree = dav.tree("/")
    result["server"] = sorted((p, e.etag) for p, e in tree.items())
    return json.dumps(result, sort_keys=True)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--base-url", required=True)
    parser.add_argument("--user", required=True)
    parser.add_argument("--password", required=True)
    parser.add_argument("--minutes", type=float, default=65)
    parser.add_argument("--work", default="/work")
    parser.add_argument("--out", default="/out/soak.json")
    parser.add_argument("--compare-only", action="store_true")
    arguments = parser.parse_args()
    global PROXY_PORT, RECORDER
    started = time.time()
    if os.environ.get("SUITE_UPSTREAM_TLS") == "1":
        proxy_server, RECORDER, _ = proxy_module.start()
        PROXY_PORT = proxy_server.server_address[1]
    state_path = arguments.out.replace(".json", "-state.json")
    resumed = None
    if not arguments.compare_only and os.path.exists(state_path):
        with open(state_path) as handle:
            resumed = json.load(handle)
        started = resumed["started"]
    errors_path = arguments.out.replace(".json", "-5xx.json")

    def dump_errors():
        entries = list(RetryDav.events)
        if RECORDER is not None:
            for entry in RECORDER.since(0):
                if not isinstance(entry["status"], int) or entry["status"] >= 500:
                    entries.append({"t": entry["t"], "method": entry["method"], "path": entry["path"], "status": entry["status"], "via": "client-proxy", "error": entry.get("error")})
        with open(errors_path, "w") as handle:
            json.dump(sorted(entries, key=lambda e: e["t"]), handle, indent=1)

    log_path = arguments.out.replace(".json", ".log")
    os.makedirs(os.path.dirname(log_path), exist_ok=True)

    def log(message):
        line = f"[{time.time() - started:7.0f}s] {message}"
        print(line, flush=True)
        with open(log_path, "a") as handle:
            handle.write(line + "\n")

    if not arguments.compare_only and resumed is None:
        shutil.rmtree(arguments.work, ignore_errors=True)
    dav = RetryDav(arguments.base_url, arguments.user, arguments.password)
    clients = [Client(label, os.path.join(arguments.work, label), arguments.base_url, arguments.user, arguments.password, log) for label in ("A", "B")]
    rng = random.Random(7)
    counts = dict(resumed["ops"]) if resumed else {}
    round_number = resumed["round"] if resumed else 0
    if resumed:
        counts.pop("rclone", None)
        log(f"resumed after an interruption at round {round_number}")
    third = Third(arguments.base_url, arguments.user, arguments.password, "/tmp/rclone-work", log)
    if not arguments.compare_only:
        third = Third(arguments.base_url, arguments.user, arguments.password, "/tmp/rclone-work", log)
        third.start()
        if resumed is None:
            for client in clients:
                for _ in range(10):
                    client.mutate()
            for client in clients:
                client.sync()
        while time.time() - started < arguments.minutes * 60:
            round_number += 1
            for _ in range(rng.randint(3, 10)):
                client = rng.choice(clients)
                action = client.mutate()
                counts[action] = counts.get(action, 0) + 1
            if rng.random() < 0.4:
                try:
                    action = server_mutation(dav, rng, round_number)
                except Exception as error:
                    action = "failed"
                    log(f"server mutation error: {error!r}"[:300])
                counts["server-" + action.split(" ")[0]] = counts.get("server-" + action.split(" ")[0], 0) + 1
            order = clients if rng.random() < 0.5 else clients[::-1]
            for client in order:
                client.sync()
            dump_errors()
            with open(state_path, "w") as handle:
                json.dump({"started": started, "t": time.time(), "elapsed": time.time() - started, "round": round_number, "ops": counts, "sync_failures": [c.failures for c in clients], "rclone": third.ops, "rclone_errors": third.errors}, handle)
            if round_number % 20 == 0:
                files, dirs = local_files(clients[0].root)
                log(f"round {round_number}: ops {counts} A has {len(files)} files {len(dirs)} dirs; sync failures {[c.failures for c in clients]}")
        third.stop_flag.set()
        third.join(1500)
        counts["rclone"] = third.ops
    log("quiescing")
    dump_errors()
    previous = None
    for attempt in range(12):
        for client in clients + clients[::-1]:
            client.sync()
        current = snapshot(clients, dav)
        if current == previous:
            break
        previous = current
    problems = []
    server_tree = dav.tree("/")
    server_files = {p.lstrip("/"): e for p, e in server_tree.items() if not e.is_dir}
    server_dirs = {p.lstrip("/") for p, e in server_tree.items() if e.is_dir}
    for client in clients:
        files, dirs = local_files(client.root)
        if set(files) != set(server_files):
            problems.append(f"{client.label}: file set differs: only local {sorted(set(files) - set(server_files))[:5]} only server {sorted(set(server_files) - set(files))[:5]}")
        if dirs != server_dirs:
            problems.append(f"{client.label}: dir set differs: only local {sorted(dirs - server_dirs)[:5]} only server {sorted(server_dirs - dirs)[:5]}")
        mismatched = []
        for path in sorted(set(files) & set(server_files)):
            if os.path.getsize(files[path]) != server_files[path].size or sha(files[path]) != dav.sha256("/" + path):
                mismatched.append(path)
        if mismatched:
            problems.append(f"{client.label}: content differs for {len(mismatched)} files, e.g. {mismatched[:5]}")
        rows = read_journal(client.root).rows
        etag_bad = [p for p, e in {**{k: v for k, v in server_files.items()}}.items() if p in rows and normalize_etag(rows[p]["etag"]) != e.etag]
        if etag_bad:
            problems.append(f"{client.label}: journal etag differs from server for {len(etag_bad)} files, e.g. {etag_bad[:3]}")
    a, b = local_files(clients[0].root)[0], local_files(clients[1].root)[0]
    if set(a) != set(b):
        problems.append(f"A and B differ: {sorted(set(a) ^ set(b))[:5]}")
    else:
        differing = [p for p in a if sha(a[p]) != sha(b[p])]
        if differing:
            problems.append(f"A and B content differs for {differing[:5]}")
    conflicts = [p for p in server_files if "conflicted copy" in p or "_conflict-" in p]
    summary = {"minutes": (time.time() - started) / 60, "rounds": round_number, "ops": counts, "syncs": [c.syncs for c in clients], "sync_failures": [c.failures for c in clients], "files_on_server": len(server_files), "dirs_on_server": len(server_dirs), "conflict_copies": len(conflicts), "rclone_errors": third.errors, "conflict_files_local": {c.label: sorted(p for p in (local_files_all(c.root))) for c in clients}, "problems": problems}
    dump_errors()
    log(json.dumps(summary, indent=1))
    os.makedirs(os.path.dirname(arguments.out), exist_ok=True)
    with open(arguments.out, "w") as handle:
        json.dump(summary, handle, indent=1)
    sys.exit(1 if problems else 0)


main()
