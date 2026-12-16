#!/usr/bin/env python3
import json
import re
import subprocess
import sys
from pathlib import Path

SEL = "LicenseRef-" + "SEL"
DUAL = re.compile(r"AGPL-3\.0-only OR " + re.escape(SEL))
ENTERPRISE_ASSETS = [
    "LICENSES/" + SEL + ".txt",
    "resources/schema/schema.json.gz",
    "resources/schema/schema.json.sha256",
]
DROPPED_PATHS = [".github", "README.md", "resources/scripts/ossify.py"]
TEXT_SUFFIXES = {
    ".rs", ".toml", ".yml", ".yaml", ".json", ".md", ".sh", ".py", ".html",
    ".css", ".js", ".txt", ".hcl", ".lock", ".min", ".sha256", ".hash",
}


def run_ossify(root: Path, upstream: Path) -> dict:
    out = subprocess.run(
        [sys.executable, "-I", str(upstream / "resources/scripts/ossify.py"), str(root / "crates")],
        check=True, capture_output=True, text=True,
    ).stdout
    stats = {}
    for key, pattern in {
        "files_removed": r"(\d+) files were completely removed",
        "crate_roots_emptied": r"(\d+) crate roots were emptied",
        "snippets_removed": r"(\d+) proprietary snippets were removed",
        "files_with_snippets": r"removed from (\d+) files",
    }.items():
        match = re.search(pattern, out)
        stats[key] = int(match.group(1)) if match else 0
    return stats


def rewrite_dual(root: Path) -> int:
    count = 0
    for path in sorted(root.rglob("*")):
        if not path.is_file() or ".git" in path.parts:
            continue
        if path.suffix not in TEXT_SUFFIXES and path.name not in {"Dockerfile", "UPGRADING", "CNAME"}:
            continue
        try:
            text = path.read_text(encoding="utf-8")
        except UnicodeDecodeError:
            continue
        new = DUAL.sub("AGPL-3.0-only", text)
        if new != text:
            path.write_text(new, encoding="utf-8")
            count += 1
    return count


def drop(root: Path) -> list:
    subprocess.run(["find", str(root / "crates"), "-type", "d", "-empty", "-delete"], check=True)
    dropped = []
    for rel in ENTERPRISE_ASSETS + DROPPED_PATHS:
        target = root / rel
        if target.is_dir():
            subprocess.run(["rm", "-rf", str(target)], check=True)
            dropped.append(rel)
        elif target.is_file():
            target.unlink()
            dropped.append(rel)
    return dropped


def main() -> None:
    root, upstream, report = Path(sys.argv[1]), Path(sys.argv[2]), Path(sys.argv[3])
    stats = run_ossify(root, upstream)
    stats["dual_licence_files_elected_agpl"] = rewrite_dual(root)
    stats["dropped_paths"] = drop(root)
    report.write_text(json.dumps(stats, indent=1), encoding="utf-8")


if __name__ == "__main__":
    main()
