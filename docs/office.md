# Office: Docs, Sheets, Slides

Started by Codex on 2026-12-16 (crates/office and a local preview), continued in this repository. Whoever works on it reads this file first.

## Principles

1. No data loss. A file is never written back without everything that was in it. What an editor cannot show is kept as an opaque element with its original XML, visible as a placeholder, and written back unchanged. A file that cannot be kept completely opens read-only with the offer to edit a copy. Every save creates a version.
2. The file in Files is the truth. Opening, sharing, permissions, versions, locks and trash are those of a.cloud. No second storage.
3. Parsing of foreign files happens in Rust, in a sandboxed child process with limits on memory, time, unpacked size and number of parts, as `crates/render` does for previews. Never in the web process, never trusted.
4. The editors look and behave like Google Docs, Sheets and Slides. The owner's screenshots are the measure, at the same window size, side by side.
5. The rules of AGENTS.md apply without exception: TypeScript, Material UI and the one theme, Inertia pages, no comments, small files, generated types from `crates/api`, tests.

## Layers

| Layer | Place | Owns |
| --- | --- | --- |
| Formats | `crates/office` | Models of document, workbook and presentation, reading and writing DOCX, XLSX, PPTX with opaque parts. No HTTP, no database |
| Conversion process | `crates/office` binary | Runs the formats on untrusted bytes, with limits |
| Contract | `crates/api` | Model types and routes, generated for TypeScript |
| Storage | `crates/core` | Editing sessions, revisions, saving as a version, permissions |
| Pages and handlers | `server` | `GET /office/{file}` and the JSON routes for saving |
| Editors | `server/resources/js/features/office/{shell,docs,sheets,slides}` | One shared shell (title, menus, toolbar, share, saved state), three editors, each loaded only when needed |

## Working together at the same time

Not in the first step, but the models are chosen for it: Yjs in the browser, yrs on the server, one shared document per file. Comments and suggestions follow on the same base.

## Order

1. Docs, Sheets and Slides open from Files, save as a version, lose nothing.
2. Look and behaviour level with the screenshots.
3. Breadth: tables, images, lists, headers and footers, more formulas, charts, layouts, themes.
4. Simultaneous editing, comments, suggestions.
