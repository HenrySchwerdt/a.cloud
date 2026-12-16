import glob
import threading
import os
import signal
import sqlite3
import subprocess
import tempfile
import time
from dataclasses import dataclass, field

TRANSFER_METHODS = ("PUT", "GET", "MKCOL", "DELETE", "MOVE", "POST", "COPY", "PROPPATCH")


@dataclass
class Run:
    returncode: int
    output: str
    seconds: float
    killed: bool
    entries: list = field(default_factory=list)

    def requests(self, method=None, contains=None):
        selected = self.entries
        if method:
            selected = [e for e in selected if e["method"] == method]
        if contains:
            selected = [e for e in selected if contains in e["path"]]
        return selected

    def transfers(self):
        return [e for e in self.entries if e["method"] in TRANSFER_METHODS and "/remote.php/dav" in e["path"]]

    def summary(self):
        counts = {}
        for entry in self.entries:
            counts[entry["method"]] = counts.get(entry["method"], 0) + 1
        return counts


@dataclass
class Journal:
    rows: dict


def read_journal(local):
    files = sorted(glob.glob(os.path.join(local, ".sync_*.db")) + glob.glob(os.path.join(local, "._sync_*.db")))
    if not files:
        return Journal({})
    connection = sqlite3.connect(f"file:{files[0]}?mode=ro", uri=True)
    try:
        rows = {}
        for path, etag, fileid, size, modtime, kind in connection.execute(
            "SELECT path, md5, fileid, filesize, modtime, type FROM metadata"
        ):
            if isinstance(path, bytes):
                path = path.decode("utf-8")
            rows[path] = {"etag": etag, "fileid": fileid, "size": size, "modtime": modtime, "type": kind}
        return Journal(rows)
    finally:
        connection.close()


def run(local, base_url, user, password, proxy_port, recorder, gate=None, kill_when=None, env=None, extra=None, timeout=1800, hidden=False):
    os.makedirs(local, exist_ok=True)
    home = tempfile.mkdtemp(prefix="ncmd-home-")
    command = ["nextcloudcmd", "--non-interactive", "--user", user, "--password", password, "--httpproxy", f"http://127.0.0.1:{proxy_port}"]
    if hidden:
        command.append("-h")
    command += list(extra or [])
    command += [local, base_url.replace("https://", "http://", 1) if os.environ.get("SUITE_UPSTREAM_TLS") == "1" else base_url]
    environment = dict(os.environ)
    environment.update({"HOME": home, "QT_QPA_PLATFORM": "offscreen", "LC_ALL": "C.UTF-8", "LANG": "C.UTF-8", "XDG_CONFIG_HOME": home})
    environment.update(env or {})
    mark = recorder.mark()
    started = time.time()
    process = subprocess.Popen(command, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, env=environment, text=True, errors="replace")
    killed = False
    if gate is not None and kill_when is not None:
        gate.arm(kill_when)
    output = []
    def pump():
        for line in process.stdout:
            output.append(line)

    reader = threading.Thread(target=pump, daemon=True)
    reader.start()
    try:
        while process.poll() is None:
            if gate is not None and kill_when is not None and gate.fired.is_set():
                process.send_signal(signal.SIGKILL)
                killed = True
                break
            if time.time() - started > timeout:
                process.send_signal(signal.SIGKILL)
                killed = True
                output.append("suite: timeout\n")
                break
            time.sleep(0.05)
        process.wait()
    finally:
        if gate is not None:
            gate.disarm()
    reader.join(5)
    time.sleep(0.3)
    return Run(process.returncode, "".join(output), time.time() - started, killed, recorder.since(mark))
