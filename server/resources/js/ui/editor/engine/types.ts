export type EngineKind = 'document' | 'presentation' | 'spreadsheet' | 'pdf'

export type CommandDescriptor = {
  id: string
  label: string
  location: string
  shortcut: string
  params: string
  enabled: boolean
  disabledReason: string | null
  replayable: boolean
  localOnly: boolean
  collab?: CollabClass
}

export type CollabClass = 'anchored' | 'exclusive' | 'local'

export type Outcome = {
  result: unknown
  revision: number
  changed: boolean
  selectionChanged: boolean
  dirty: boolean
  canUndo: boolean
  canRedo: boolean
  dirtyFromPage: number | null
}

export type CommittedOp = { seq: number; baseSeq: number; author: string; command: string; params: unknown }

export type HistoryMode = 'coalesce' | 'perRun'

export type PageBox = { w: number; h: number; number: number }

export type CaretBox = { page: number; x: number; top: number; height: number; width: number }

export type SelectionBox = { page: number; x: number; y: number; w: number; h: number }

export type ViewInfo = {
  revision: number
  pages: PageBox[]
  caret: CaretBox | null
  selection: SelectionBox[]
  layoutMs: number
}

export type TileQuery = { page: number; x: number; y: number; w: number; h: number; scale: number }

export type Raster = { width: number; height: number; rgba: Uint8ClampedArray<ArrayBuffer> }

export type EngineState = {
  kind: EngineKind
  title: string
  revision: number
  dirty: boolean
  canUndo: boolean
  canRedo: boolean
  undoDepth: number
  words: number
  selectedText: string
}

export type EngineBackend = {
  run: (id: string, params: string) => string
  commands: () => string
  view: (query: string) => string
  tile: (query: string) => { width: number; height: number; rgba: Uint8Array }
  state: () => string
  save: (format: string) => Uint8Array
  undo: () => string
  redo: () => string
  runRemote: (id: string, params: string) => string
  setHistoryMode: (mode: HistoryMode) => void
  setAuthor: (author: string) => void
  anchoredParams: (params: string) => string
  applyCommitted: (op: string) => string
  setAutocorrect: (on: boolean) => void
}
