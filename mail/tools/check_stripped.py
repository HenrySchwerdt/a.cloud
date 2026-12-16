#!/usr/bin/env python3
import gzip
import re
import sys
from pathlib import Path

SEL = "LicenseRef-" + "SEL"
PHRASES = [SEL, "Stalwart Enterprise " + "License", "Enterprise " + "Edition license"]
FORBIDDEN_NAMES = [
    "LICENSES/" + SEL + ".txt",
    "resources/schema/schema.json.gz",
    "resources/schema/schema.json.sha256",
]
FORBIDDEN_DIRS = ("enterprise",)
DEFAULT_FEATURES = re.compile(r"^default\s*=\s*\[(.*?)\]", re.M | re.S)


def scan_file(path: Path, rel: str, problems: list) -> None:
    data = path.read_bytes()
    if path.suffix == ".gz":
        try:
            data = gzip.decompress(data)
        except OSError:
            pass
    text = data.decode("utf-8", errors="ignore")
    for phrase in PHRASES:
        if phrase in text:
            problems.append(f"marker '{phrase}' in {rel}")
            return


def main() -> int:
    root = Path(sys.argv[1])
    problems = []
    for rel in FORBIDDEN_NAMES:
        if (root / rel).exists():
            problems.append(f"enterprise asset present: {rel}")
    for path in sorted(root.rglob("*")):
        rel = str(path.relative_to(root))
        if ".git" in path.parts or "target" in path.relative_to(root).parts[:1]:
            continue
        if path.is_dir():
            if path.name in FORBIDDEN_DIRS:
                problems.append(f"enterprise directory present: {rel}")
            continue
        if path.name.lower().startswith("enterprise") or path.name.lower().endswith("-enterprise.rs"):
            problems.append(f"enterprise file present: {rel}")
        scan_file(path, rel, problems)
    manifest = root / "crates/main/Cargo.toml"
    match = DEFAULT_FEATURES.search(manifest.read_text(encoding="utf-8"))
    if match is None or "enterprise" in match.group(1):
        problems.append("crates/main default features enable enterprise")
    for problem in problems:
        sys.stderr.write(problem + "\n")
    if problems:
        sys.stderr.write(f"stripped-tree check FAILED: {len(problems)} problem(s)\n")
        return 1
    sys.stdout.write("stripped-tree check passed\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
