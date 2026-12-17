import { existsSync, readFileSync } from 'node:fs'
import { EngineSession } from '@/ui/editor/engine/session'
import type { EngineBackend } from '@/ui/editor/engine/types'

const GENERATED = 'resources/js/generated/editor/presentation'
const CORPUS = '../crates/office/tests/corpus/pptx'

export const deckWasmBuilt = existsSync(`${GENERATED}/acloud_editor_wasm_bg.wasm`) && existsSync(`${CORPUS}/font-color.pptx`)

let ready: Promise<typeof import('../../../../../generated/editor/presentation/acloud_editor_wasm.js')> | null = null

async function glue() {
  ready ??= import('../../../../../generated/editor/presentation/acloud_editor_wasm.js').then((module) => {
    module.initSync({ module: readFileSync(`${GENERATED}/acloud_editor_wasm_bg.wasm`) })
    for (const face of ['LiberationSans-Regular', 'Carlito-Regular']) {
      const path = `public/engine-fonts/${face}.ttf`
      if (existsSync(path)) module.addFont(readFileSync(path))
    }
    return module
  })
  return ready
}

export function corpusDeck(name = 'font-color.pptx'): Uint8Array {
  return readFileSync(`${CORPUS}/${name}`)
}

export async function openDeck(name = 'font-color.pptx'): Promise<EngineSession> {
  const module = await glue()
  const backend: EngineBackend = module.Session.open('presentation', name, corpusDeck(name))
  return EngineSession.fromBackend(backend, 'presentation')
}
