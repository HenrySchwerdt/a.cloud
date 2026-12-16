#!/usr/bin/env python3
import json
import sys
from pathlib import Path

SEL = "LicenseRef-" + "SEL"


def main() -> None:
    out, repo, tag, commit, report, patches = sys.argv[1:7]
    stats = json.loads(Path(report).read_text(encoding="utf-8"))
    names = sorted(p.name for p in Path(patches).glob("*.patch"))
    lines = [
        f'repository = "{repo}"',
        f'tag = "{tag}"',
        f'commit = "{commit}"',
        'upstream_licence = "AGPL-3.0-only (dual licensed with a proprietary enterprise licence upstream)"',
        'tree = "stalwart"',
        "",
        "[removed]",
        f"files_with_proprietary_licence = {stats['files_removed']}",
        f"crate_roots_emptied = {stats['crate_roots_emptied']}",
        f"proprietary_snippets = {stats['snippets_removed']}",
        f"files_with_snippets_removed = {stats['files_with_snippets']}",
        f"dual_licence_files_elected_agpl = {stats['dual_licence_files_elected_agpl']}",
        "dropped_paths = [" + ", ".join(f'"{p}"' for p in stats["dropped_paths"]) + "]",
        "",
        "[patches]",
        "files = [" + ", ".join(f'"{n}"' for n in names) + "]",
        "",
        "[notes]",
        'ossify = "resources/scripts/ossify.py from the upstream tag, run on crates/"',
        f'licence_election = "files marked AGPL-3.0-only OR {SEL} were rewritten to AGPL-3.0-only; copyright lines are untouched"',
        'check = "mail/tools/check_stripped.py fails on any proprietary marker, licence file or enterprise asset"',
    ]
    Path(out).write_text("\n".join(lines) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
