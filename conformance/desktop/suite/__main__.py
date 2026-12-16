import argparse
import json
import os
import shutil
import sys
import time
import ssl
import urllib.request

from . import proxy as proxy_module
from .core import Context, execute
from .provision import credentials_from_environment, provision_with_ocs
from .scenarios import ALL


def wait_ready(base_url, seconds):
    deadline = time.time() + seconds
    last = None
    while time.time() < deadline:
        try:
            with urllib.request.urlopen(base_url + "/status.php", timeout=10, context=ssl._create_unverified_context()) as response:
                if b'"installed":true' in response.read().replace(b" ", b""):
                    return
        except Exception as error:
            last = error
        time.sleep(3)
    raise SystemExit(f"server not ready at {base_url}: {last}")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--target", required=True)
    parser.add_argument("--base-url", required=True)
    parser.add_argument("--provision", choices=("ocs", "env"), required=True)
    parser.add_argument("--admin", default="")
    parser.add_argument("--quota-label", default="20 MB")
    parser.add_argument("--scenario", action="append", default=[])
    parser.add_argument("--out", default="/out")
    parser.add_argument("--work", default="/work")
    arguments = parser.parse_args()
    arguments.scenario += [s for s in os.environ.get("SUITE_SCENARIOS", "").split(",") if s]
    wait_ready(arguments.base_url, 600)
    if arguments.provision == "ocs":
        login, password = arguments.admin.split(":", 1)
        users = provision_with_ocs(arguments.base_url, login, password, arguments.quota_label)
    else:
        users = credentials_from_environment(os.environ)
    artifacts = os.path.join(arguments.out, arguments.target)
    shutil.rmtree(artifacts, ignore_errors=True)
    os.makedirs(artifacts, exist_ok=True)
    shutil.rmtree(arguments.work, ignore_errors=True)
    os.makedirs(arguments.work, exist_ok=True)
    server, recorder, gate = proxy_module.start()
    context = Context(arguments.target, arguments.base_url, users, server, recorder, gate, arguments.work, artifacts)
    results = []
    selected = [item for item in ALL if not arguments.scenario or any(item[0].startswith(s) for s in arguments.scenario)]
    for name, function in selected:
        print(f"== {name}", flush=True)
        result = execute(context, name, function)
        for check in result.checks:
            print(f"   [{'ok' if check['ok'] else 'FAIL'}] {check['message']}", flush=True)
        for note in result.notes:
            print(f"   note: {note}", flush=True)
        if result.error:
            print(f"   {result.status}: {result.error}", flush=True)
        print(f"== {name}: {result.status.upper()} in {result.seconds:.0f}s", flush=True)
        results.append(result)
        shutil.rmtree(os.path.join(arguments.work, name), ignore_errors=True)
        with open(os.path.join(artifacts, "results.json"), "w", encoding="utf-8") as handle:
            json.dump([r.__dict__ for r in results], handle, indent=1, ensure_ascii=False)
    recorder.dump(os.path.join(artifacts, "all-requests.jsonl"))
    failed = [r for r in results if r.status != "pass"]
    print("\nSUMMARY " + arguments.target)
    for r in results:
        print(f"  {r.status.upper():8} {r.name}")
    sys.exit(1 if failed else 0)


main()
