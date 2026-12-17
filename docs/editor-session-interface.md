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

## Additions for collaboration (additive)

```ts
class Session {
  runRemote(id: string, params: string): string   // like run, for a command that came from another client
  setHistoryMode(mode: 'coalesce' | 'perRun'): void
}
```

- `setHistoryMode('perRun')`: every `run` pushes exactly one undo entry. Typing no longer joins across calls (the host closes the typing group before each command). `'coalesce'` (the default) keeps normal typing undo. Collaboration uses `perRun`, which makes `historyDepth()` grow by one per applied local command, as `features/collab` `EngineHost` requires.
- `runRemote`: applies the command, then clears the local undo and redo stacks and reports `canUndo: false`, `canRedo: false`. Snapshots in the engine's history do not contain the remote change, so undoing through one would undo someone else's edit. The policy is therefore: Undo reaches back to the last remote operation, and the rebaser's own undo of pending commands happens before the remote run. No engine patch is needed (`Session::reset_history` is public).

## Anchored operations (additive)

```ts
class Session {
  setAuthor(author: string): void                      // names the local user; remote operations by others map the local caret
  anchoredParams(params: string): string               // params JSON with the author's selection in "@at"; submit this to the sequencer
  applyCommitted(op: string): string                   // op = { seq, baseSeq, author, command, params } JSON; returns Outcome JSON
}
```

`applyCommitted` is for operations in log order, from other authors and, once acknowledged, from the local author. It reads and removes `@at`, maps it through the effects of the operations with `baseSeq < seq' < seq` by other authors, sets the selection, runs the command, records the effect, and maps the local caret when the author is somebody else. See section 10 of `docs/editing-architecture.md` for the mapping rules, tests and limits. `run` stays the call for local, unsent edits and for the keyboard.

The worker has the same three methods: `setAuthor { author }`, `anchoredParams { params }` (result is the params object) and `applyCommitted { op }` (result is `Outcome`); `recover` replays committed operations through `applyCommitted`.

## Worker protocol

`generated/editor/document/worker.js` (source: `crates/editor/wasm/worker.js`, `worker-handler.js`) runs the module in a Web Worker. The page creates `new Worker(url, { type: 'module' })` and talks in request and response messages. `createHandler(glue)` in `worker-handler.js` is the same code without the `self` wiring, so it is tested in Node.

Request: `{ id: number, method: string, args?: object }`. Response: `{ id, ok: true, result }` or `{ id, ok: false, error: string, trapped: boolean }`. One response per request, in any order; the page matches by `id`.

| method | args | result |
| --- | --- | --- |
| `init` | `{ module: URL string or bytes of the .wasm, fontFiles?: Uint8Array[] }` | `null`; call once before `open` |
| `open` | `{ kind, name, bytes: Uint8Array }` | `null`; the worker keeps `bytes` and the log for `recover` |
| `run` | `{ command, params, origin?: 'local' or 'remote' }` | `Outcome` |
| `undo`, `redo`, `commands`, `state` | none | `Outcome`, `Outcome`, `CommandDescriptor[]`, `EngineState` |
| `view` | `{ query?: object }` | `ViewInfo` |
| `tile` | `{ query: TileQuery }` | `{ width, height, rgba: Uint8Array }`; `rgba.buffer` is transferred (list it in `postMessage`'s transfer list) |
| `save` | `{ format }` | `Uint8Array`; its buffer is transferred |
| `setHistoryMode` | `{ mode }` | `null` |
| `recover` | none | `{ replayed: number }` |

Errors: a thrown engine error (refused command, bad file) gives `ok: false, trapped: false` and leaves the session usable. A wasm trap (`WebAssembly.RuntimeError`, which is what a Rust panic becomes, because wasm cannot unwind) gives `trapped: true`; the worker then answers every request except `recover` and `init` with `trapped: true`. `recover` boots a fresh module instance, reopens the original bytes and replays every command of the log that changed the document, in order, then answers; the command that trapped is not in the log (only successful runs that changed the document are). The page should show a notice, call `recover`, and re-request `view`.

## Contract with `features/collab` (`EngineHost`)

`EngineSession` (the TypeScript wrapper) has `run(command, params, origin?) => boolean`, `undo()`, `redo()` and `historyDepth()`. Two engine behaviours break the rebaser's assumptions and need an upstream change in `wordcraft-engine` (`Session` keeps its history private):

1. Consecutive `text.insert` calls join into one undo step (`undoDepth` grows once for five letters), so "one local run pushes exactly one history entry" does not hold. A switch that ends the typing run before every command is needed.
2. A remote-origin run must not enter the user's undo history; the engine has no such mode.
