import type { EngineBackend, EngineKind } from './types'

type Glue = {
  default: (input: { module_or_path: string }) => Promise<unknown>
  Session: { open: (kind: string, name: string, bytes: Uint8Array) => EngineBackend }
  addFont?: (bytes: Uint8Array) => number
}

type Loader = () => Promise<Glue>

async function boot(glue: Promise<Glue>, wasm: Promise<{ default: string }>): Promise<Glue> {
  const [module, binary] = await Promise.all([glue, wasm])
  await module.default({ module_or_path: binary.default })
  return module
}

const LOADERS: Partial<Record<EngineKind, Loader>> = {
  document: () => boot(import('@/generated/editor/document/acloud_editor_wasm.js'), import('@/generated/editor/document/acloud_editor_wasm_bg.wasm?url')),
  presentation: () => boot(import('@/generated/editor/presentation/acloud_editor_wasm.js'), import('@/generated/editor/presentation/acloud_editor_wasm_bg.wasm?url')),
  pdf: () => boot(import('@/generated/editor/pdf/acloud_editor_wasm.js'), import('@/generated/editor/pdf/acloud_editor_wasm_bg.wasm?url')),
  spreadsheet: () => boot(import('@/generated/editor/spreadsheet/acloud_editor_wasm.js'), import('@/generated/editor/spreadsheet/acloud_editor_wasm_bg.wasm?url')),
}

const loaded = new Map<EngineKind, Promise<Glue>>()

export function discardModule(kind?: EngineKind): void {
  if (kind) loaded.delete(kind)
  else loaded.clear()
}

export async function openBackend(kind: EngineKind, name: string, bytes: Uint8Array, fonts: readonly Uint8Array[]): Promise<EngineBackend> {
  const loader = LOADERS[kind]
  if (!loader) throw new Error(`The ${kind} engine is not built into this page`)
  const pending = loaded.get(kind) ?? loader()
  loaded.set(kind, pending)
  const module = await pending
  for (const font of fonts) module.addFont?.(font)
  return module.Session.open(kind, name, bytes)
}
