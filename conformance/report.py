import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ART = os.path.join(HERE, "artifacts")


def load(path):
    try:
        with open(path) as handle:
            return json.load(handle)
    except FileNotFoundError:
        return None


def desktop_table(name):
    rows = load(os.path.join(ART, name, "results.json"))
    if rows is None:
        return {}
    return {r["name"]: r for r in rows}


def main():
    control = desktop_table("control")
    ours = desktop_table("ours")
    names = sorted(set(control) | set(ours))
    out = ["# Conformance results", "", "## Desktop sync engine (nextcloudcmd)", "", "| scenario | control (Nextcloud) | a.cloud |", "| --- | --- | --- |"]
    for name in names:
        out.append(f"| {name} | {control.get(name, {}).get('status', '-')} | {ours.get(name, {}).get('status', '-')} |")
    out.append("")
    for name in names:
        record = ours.get(name)
        if record and record["status"] != "pass":
            out.append(f"### a.cloud {name}: {record['status']}")
            for check in record["checks"]:
                if not check["ok"]:
                    out.append(f"- {check['message']}")
            if record["error"]:
                out.append(f"- error: `{record['error'].strip().splitlines()[-1]}`")
            out.append("")
    for label, folder in (("control (Nextcloud)", "control-mobile"), ("a.cloud", "ours-mobile")):
        rows = load(os.path.join(ART, folder, "replay-results.json"))
        out.append(f"## Mobile replay, {label}")
        out.append("")
        if rows is None:
            out.append("not run")
            out.append("")
            continue
        out.append("| client | step | result |")
        out.append("| --- | --- | --- |")
        for row in rows:
            out.append(f"| {row['client']} | {row['step']} | {row['status']} |")
        out.append("")
        for row in rows:
            for message in row["failures"]:
                out.append(f"- FAIL {row['client']} {row['step']}: {message}")
            for message in row["warnings"]:
                out.append(f"- warn {row['client']} {row['step']}: {message}")
        out.append("")
    sys.stdout.write("\n".join(out) + "\n")


main()
