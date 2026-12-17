import { WorkerBackend } from './worker'
import type { EngineBackend, EngineKind } from './types'

export type Opened = { backend: EngineBackend; stop: () => void }

export async function openBackend(kind: EngineKind, name: string, bytes: Uint8Array, fonts: readonly Uint8Array[]): Promise<Opened> {
  if (kind !== 'document') throw new Error(`The ${kind} engine is not built into this page`)
  const [wasm] = await Promise.all([import('@/generated/editor/document/acloud_editor_wasm_bg.wasm?url')])
  const worker = new WorkerBackend(new Worker(new URL('../../../generated/editor/document/worker.js', import.meta.url), { type: 'module' }))
  await worker.init(wasm.default, fonts)
  await worker.open(kind, name, bytes)
  return { backend: worker.backend(), stop: () => worker.stop() }
}
