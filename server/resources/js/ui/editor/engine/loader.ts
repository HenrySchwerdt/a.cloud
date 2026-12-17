import type { EngineBackend, EngineKind } from './types'

type Module = typeof import('@/generated/editor/document/acloud_editor_wasm.js')

let loaded: Promise<Module> | null = null

async function boot(): Promise<Module> {
  const [module, wasm] = await Promise.all([
    import('@/generated/editor/document/acloud_editor_wasm.js'),
    import('@/generated/editor/document/acloud_editor_wasm_bg.wasm?url'),
  ])
  await module.default({ module_or_path: wasm.default })
  return module
}

export function discardModule(): void {
  loaded = null
}

export async function openBackend(kind: EngineKind, name: string, bytes: Uint8Array, fonts: readonly Uint8Array[]): Promise<EngineBackend> {
  if (kind !== 'document') throw new Error(`The ${kind} engine is not built into this page`)
  loaded ??= boot()
  const module = await loaded
  for (const font of fonts) module.addFont(font)
  return module.Session.open(kind, name, bytes)
}
