# Editor adapters: notes for the orchestrator

Changes to shared contracts, all additive.

## Spreadsheet (gridcraft)

- `CommandDescriptor.collab` (`'anchored' | 'exclusive' | 'local'`) in `crates/editor/host/src/host.rs` and `engine/types.ts` (optional there). The document adapter fills it from `mutates` (anchored or local). The spreadsheet host classes every command: `local` for what is not undoable (selection, view, queries) and for undo and redo, `exclusive` for structural commands (rows, columns, sheets, sort, remove duplicates), `anchored` for the rest.
- `EditorAdapter.Canvas` (optional): replaces the page viewport in `EditorHost` for engines that draw their own surface. The grid is drawn by the page from `view`; there are no raster tiles.
- `EngineSession.window(query)`: `view` with a query, uncached. The default `view()` keeps its meaning and for a workbook returns the first window with the usual `pages` (one per sheet), `caret` (the active cell in cell units) and `selection` (ranges in cell units), so the format store fingerprint works.
- `engine/loader.ts` loads the wasm module per kind. `crates/editor/wasm/build.sh <out> <kind>` builds one module per kind (`--no-default-features --features <kind>`); the default stays `document`. `addFont` exists in the document module only.
- The host feature `spreadsheet` pulls `gridcraft-engine` into the editor workspace (same craft-libs `[patch]` as the engines workspace). Default features of `acloud-editor` are `document` and `spreadsheet`; the wasm crate builds with `default-features = false`.
- The native child `acloud-editor` takes the kind from its arguments for `checkpoint`, `probe` and `convert`, and names the file by kind (`xlsx`).

## Needs a change outside this branch

- `crates/office/src/editor_child.rs::checkpoint_in_child` passes `"document"` to the child. It needs the kind (`document`, `spreadsheet`) from `shared::kind_of(&entry)` in `server/src/routes/editing.rs` and `server/src/services/office.rs`, so spreadsheet checkpoints replay on the original workbook. The child already accepts `checkpoint spreadsheet`.
- CI: the engines job builds `crates/editor/wasm/build.sh <out> spreadsheet` next to `document`. `server/resources/js/ui/editor/engine/loader.ts` references both modules, so every web build needs both generated directories.
- Command labels in the toolbar, menus and palette come from the engine in English. German labels per command id are in `features/office/engine/adapters/spreadsheet/de.ts` with a coverage test against the real registry; wiring them into the chrome is the editor UI session's call (the chrome does not take a label table yet).
- `view.zoom` on the grid: the grid ignores the page zoom for now (its zoom steps are fixed at 100 %).
