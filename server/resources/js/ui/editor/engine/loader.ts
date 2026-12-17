import { WorkerBackend } from './worker'
import type { EngineBackend, EngineKind } from './types'

export type Opened = { backend: EngineBackend; stop: () => void }

type Parts = { wasm: Promise<{ default: string }>; worker: () => Worker }

const PARTS: Partial<Record<EngineKind, () => Parts>> = {
  document: () => ({
    wasm: import('@/generated/editor/document/acloud_editor_wasm_bg.wasm?url'),
    worker: () => new Worker(new URL('../../../generated/editor/document/worker.js', import.meta.url), { type: 'module' }),
  }),
  spreadsheet: () => ({
    wasm: import('@/generated/editor/spreadsheet/acloud_editor_wasm_bg.wasm?url'),
    worker: () => new Worker(new URL('../../../generated/editor/spreadsheet/worker.js', import.meta.url), { type: 'module' }),
  }),
  presentation: () => ({
    wasm: import('@/generated/editor/presentation/acloud_editor_wasm_bg.wasm?url'),
    worker: () => new Worker(new URL('../../../generated/editor/presentation/worker.js', import.meta.url), { type: 'module' }),
  }),
}

export async function openBackend(kind: EngineKind, name: string, bytes: Uint8Array, fonts: readonly Uint8Array[]): Promise<Opened> {
  const parts = PARTS[kind]?.()
  if (!parts) throw new Error(`The ${kind} engine is not built into this page`)
  const wasm = await parts.wasm
  const worker = new WorkerBackend(parts.worker())
  await worker.init(wasm.default, fonts)
  await worker.open(kind, name, bytes)
  return { backend: worker.backend(), stop: () => worker.stop() }
}
