declare module '@/generated/editor/document/acloud_editor_wasm.js' {
  export class Session {
    static open(kind: string, name: string, bytes: Uint8Array): Session
    run(id: string, params: string): string
    commands(): string
    view(query: string): string
    tile(query: string): { width: number; height: number; rgba: Uint8Array }
    state(): string
    save(format: string): Uint8Array<ArrayBuffer>
    undo(): string
    redo(): string
    runRemote(id: string, params: string): string
    setHistoryMode(mode: 'coalesce' | 'perRun'): void
    setAuthor(author: string): void
    anchoredParams(params: string): string
    applyCommitted(op: string): string
    setAutocorrect(on: boolean): void
    free(): void
  }
  export function addFont(bytes: Uint8Array): number
  export default function init(input?: { module_or_path: string | URL | ArrayBuffer | Uint8Array } | string | URL): Promise<unknown>
}

declare module '@/generated/editor/document/acloud_editor_wasm_bg.wasm?url' {
  const url: string
  export default url
}

declare module '@/generated/editor/spreadsheet/acloud_editor_wasm.js' {
  export class Session {
    static open(kind: string, name: string, bytes: Uint8Array): Session
    run(id: string, params: string): string
    commands(): string
    view(query: string): string
    tile(query: string): { width: number; height: number; rgba: Uint8Array }
    state(): string
    save(format: string): Uint8Array<ArrayBuffer>
    undo(): string
    redo(): string
    runRemote(id: string, params: string): string
    setHistoryMode(mode: 'coalesce' | 'perRun'): void
    setAuthor(author: string): void
    anchoredParams(params: string): string
    applyCommitted(op: string): string
    setAutocorrect(on: boolean): void
    free(): void
  }
  export default function init(input?: { module_or_path: string | URL | ArrayBuffer | Uint8Array } | string | URL): Promise<unknown>
}

declare module '@/generated/editor/spreadsheet/acloud_editor_wasm_bg.wasm?url' {
  const url: string
  export default url
}

declare module '@/generated/editor/presentation/acloud_editor_wasm.js' {
  export class Session {
    static open(kind: string, name: string, bytes: Uint8Array): Session
    run(id: string, params: string): string
    commands(): string
    view(query: string): string
    tile(query: string): { width: number; height: number; rgba: Uint8Array }
    state(): string
    save(format: string): Uint8Array<ArrayBuffer>
    undo(): string
    redo(): string
    runRemote(id: string, params: string): string
    setHistoryMode(mode: 'coalesce' | 'perRun'): void
    setAuthor(author: string): void
    anchoredParams(params: string): string
    applyCommitted(op: string): string
    setAutocorrect(on: boolean): void
    free(): void
  }
  export function addFont(bytes: Uint8Array): number
  export function initSync(input: { module: BufferSource }): unknown
  export default function init(input?: { module_or_path: string | URL | ArrayBuffer | Uint8Array } | string | URL): Promise<unknown>
}

declare module '@/generated/editor/presentation/acloud_editor_wasm_bg.wasm?url' {
  const url: string
  export default url
}
