# Editor session interface

The browser build of `crates/editor/wasm` exports one class and one function. Everything is JSON text in and out except pixels and file bytes. Source: `crates/editor/wasm/src/lib.rs`, TypeScript wrapper: `server/resources/js/ui/editor/engine/session.ts`.

```ts
class Session {
  static open(kind: 'document' | 'presentation' | 'spreadsheet' | 'pdf', name: string, bytes: Uint8Array): Session  // throws a string on a bad file
  run(id: string, params: string): string        // params is JSON, returns Outcome JSON, throws on refusal or failure
  commands(): string                             // CommandDescriptor[] JSON
  view(query: string): string                    // ViewInfo JSON, query is JSON (document: {})
  tile(query: string): Tile                      // pixels
  state(): string                                // EngineState JSON
  save(format: string): Uint8Array               // 'docx' for documents
  undo(): string                                 // Outcome JSON
  redo(): string                                 // Outcome JSON
  free(): void
}
function addFont(bytes: Uint8Array): number      // TTF/OTF/TTC, returns the number of faces added; call before open
class Tile { width: number; height: number; rgba: Uint8Array }  // straight RGBA, row-major
```

## JSON shapes

```ts
type Outcome = {
  result: unknown            // the engine's own result (document: the selection after the command)
  revision: number           // grows by one for every run that changed the document
  changed: boolean           // the document content or formatting changed
  selectionChanged: boolean
  dirty: boolean
  canUndo: boolean
  canRedo: boolean
  dirtyFromPage: number | null   // additive: first page (0-based) that may have changed, null when the document did not change; pages before it keep their pixels
}

type CommandDescriptor = {
  id: string                 // registry id, e.g. 'format.bold', 'text.insert', 'caret.set'
  label: string
  location: string           // 'Home › Font': tab and group, used to generate menus
  shortcut: string           // portable notation, 'Mod+B', alternatives separated by ' / '
  params: string             // human description of the JSON params
  enabled: boolean
  disabledReason: string | null
  replayable: boolean        // changes the document: becomes a collaboration operation
  localOnly: boolean         // caret, selection, view: never leaves the client
}

type ViewInfo = {
  revision: number
  pages: { w: number; h: number; number: number }[]       // points
  caret: { page: number; x: number; top: number; height: number; width: number } | null   // 0-based page, points
  selection: { page: number; x: number; y: number; w: number; h: number }[]
  layoutMs: number
}

type TileQuery = { page: number; x: number; y: number; w: number; h: number; scale: number }  // points; scale = pixels per point, 0.25 to 4

type EngineState = {
  kind: 'document'; title: string; revision: number; dirty: boolean
  canUndo: boolean; canRedo: boolean; undoDepth: number
  words: number; selectedText: string
}
```

## Commands the page uses

| Purpose | Command | Params |
| --- | --- | --- |
| Click or drag | `caret.set` | `{ page, x, y, extend? }` page 0-based, x and y in points |
| Typing and IME commit | `text.insert` | `{ text }` |
| Enter, Backspace | `text.newParagraph`, `text.backspace` | `{}` |
| Arrows, Home, End | `caret.left`, `caret.right`, `caret.up`, `caret.down`, `caret.home`, `caret.end`, ... | `{ extend? }` |
| Formatting | `format.bold`, `format.italic`, `format.underline`, `para.alignLeft`, ... | `{}` |
| Select all | `select.all` | `{}` |
| History | `edit.undo`, `edit.redo` (or `undo()`, `redo()`) | `{}` |

## Refusals

`run` refuses ids starting with `file.`, `macro.`, `automate.`, `app.`, `window.`, `python.`, `options.`, `packs.`, params named `path`, `url`, `uri`, `command`, `script`, `program`, and params over 16 MiB. These ids are also left out of `commands()`. `open` refuses files over 96 MiB. `tile` clamps its rectangle to 4000 points and the scale to 0.25 to 4.

## Contract with `features/collab` (`EngineHost`)

`EngineSession` (the TypeScript wrapper) has `run(command, params, origin?) => boolean`, `undo()`, `redo()` and `historyDepth()`. Two engine behaviours break the rebaser's assumptions and need an upstream change in `wordcraft-engine` (`Session` keeps its history private):

1. Consecutive `text.insert` calls join into one undo step (`undoDepth` grows once for five letters), so "one local run pushes exactly one history entry" does not hold. A switch that ends the typing run before every command is needed.
2. A remote-origin run must not enter the user's undo history; the engine has no such mode.
