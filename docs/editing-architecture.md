# One editing architecture for every file type

Decision of the owner, 2026-12-17. It replaces the per-type editors in `crates/office` and
`server/resources/js/features/office`, and the "evaluate and cherry-pick" approach of
`docs/office-crates-spike.md`.

## Why

The ArtCraft repositories (github.com/storytold, all MIT OR Apache-2.0, no `unsafe`) already have,
per file type, a headless editing engine with a command registry, sessions, undo, layout and
rendering, and they build for wasm32. Their GUI (`ui-egui`) is a separate top layer that we do not
use. We take the engines and write the parts that are ours exactly once: the web shell, the
collaboration pipeline and the storage. A new editable type then means adding one engine adapter,
not a new editor.

| Type | Engine (headless) | Formats through |
| --- | --- | --- |
| Documents | `wordcraft/crates/engine` (+ `layout`, `render`, `docx`, `docbin`, `formats`) | craft-docx, craft-wordmodel, rtf, odt, doc, markdown |
| Workbooks | `gridcraft/crates/engine` (+ `calc`, `formula`, `functions`, `numfmt`, `chart`) | gridcraft-xlsx, craft-xls, craft-ods, craft-csv |
| Presentations | `deckcraft/crates/engine` (+ `model`, `text`, `render`, `anim`) | deckcraft-pptx, deckcraft-ppt |
| PDF | `pdfcraft/crates/engine` (+ `edit`, `annot`, `forms`, `organize`, `redact`, `sign`) | pdfcraft `cos`, `model` |

Not used: every `ui-egui`, `mcp`, `zotero`, `ocr`, `js` and desktop-platform crate.

## Layers

1. **Engines** (upstream, pinned git dependencies). One `rev` per repository and one craft-libs
   `rev` for all of them, unified with `[patch]` when the app repositories pin different ones.
   Recorded in `NOTICE` and `deny.toml` (`allow-git`). Updates come by changing the pins and
   passing the gates below.
2. **`crates/editor`** (ours, thin). One interface for every type:
   `open(bytes, kind) -> Session`, `run(session, command_id, params) -> Change`,
   `commands(session) -> [CommandSpec]` (id, label, shortcut, enabled),
   `view(session, viewport) -> View` (raster tiles plus caret, selection and hit boxes),
   `undo`, `redo`, `save(session, format) -> bytes`. One adapter per engine; nothing else.
   It is built twice:
   - **wasm** (`crates/editor/wasm`, outside the workspace like `crates/numfmt/wasm`, since
     wasm-bindgen needs `unsafe`). The browser opens, edits, lays out and renders.
   - **native** inside the sandboxed `acloud-office` child (`crates/sandbox`). The server uses it
     only to write checkpoints and for conversions.
3. **Web shell** (`server/resources/js/ui/editor`). One `EditorHost` for every type: it loads the
   wasm of the kind lazily, draws `View` on a canvas, puts an input layer on top for caret,
   selection and IME, and builds toolbars, menus and shortcuts from `commands()` with our shadcn
   components. A type does not get its own editor; it gets at most a small panel config.
4. **Collaboration, once for every type.** A change is a command: `{doc, base_seq, command,
   params}`. Core keeps one sequencer per document (an ops table, SQL in `crates/core`). It assigns
   `seq` and fans the ops out over the existing live channel. A client applies remote ops in
   `seq` order and rebases its own pending ones (undo pending, apply remote, reapply pending). The
   engines are deterministic, so every client converges. A pending op that no longer applies is
   dropped with a notice. Presence (carets, selections) uses the same channel.
5. **Storage.** The original file stays the source. Every N ops or after idle time the server
   replays the log in the sandboxed child, writes the file with the engine's package-preserving
   writer, stores a file version and truncates the log. A Nextcloud client syncs the file as
   before.

## Where computation runs

Opening, editing, recalculation, layout and rendering all run in the browser. The browser is the
sandbox for files the user opens there. The server only orders ops, stores them and writes
checkpoints, and parses untrusted bytes only in the sandboxed child. Thumbnails and search
extraction keep their sandboxed binaries until the engines replace them.

## Gates for adoption and for every pin update

- All tests in `crates/office`, `server/tests/office*` and the office e2e suite pass, or are
  replaced by equal tests on the new path.
- Round trip on our corpus: open and save keeps unknown parts (package preservation).
- Collaboration tests: two clients and concurrent ops on every type converge to the same bytes.
- The wasm size per kind is measured and reported. It is loaded lazily, only when the editor
  opens.
- CSP: `script-src` gets `'wasm-unsafe-eval'` and nothing broader.
- `cargo xtask verify`, clippy and the web checks are green.

## Order

1. `crates/editor`, the wasm build, `EditorHost` and the collaboration pipeline, with documents
   as the first type, end to end. Then delete the old document editor.
2. Presentations, then workbooks. IronCalc goes away; German formula input is added in the
   adapter or upstream.
3. PDF editing.
4. Thumbnails and text extraction move onto the engines where that removes code.

Old code of a type is deleted in the same change that switches the type over.
