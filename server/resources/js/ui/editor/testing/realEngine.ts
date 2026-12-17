import { existsSync, readFileSync } from 'node:fs'
import { EngineSession } from '../engine/session'
import type { EngineBackend } from '../engine/types'

const GENERATED = 'resources/js/generated/editor/document'
const CORPUS = '../crates/office/tests/corpus/docx'

export const wasmBuilt = existsSync(`${GENERATED}/acloud_editor_wasm_bg.wasm`) && existsSync(`${CORPUS}/lo-report.docx`)

let ready: Promise<typeof import('../../../generated/editor/document/acloud_editor_wasm.js')> | null = null

async function glue() {
  ready ??= import('../../../generated/editor/document/acloud_editor_wasm.js').then((module) => {
    module.initSync({ module: readFileSync(`${GENERATED}/acloud_editor_wasm_bg.wasm`) })
    for (const face of ['LiberationSans-Regular', 'LiberationSerif-Regular', 'Carlito-Regular']) {
      const path = `public/engine-fonts/${face}.ttf`
      if (existsSync(path)) module.addFont(readFileSync(path))
    }
    return module
  })
  return ready
}

export async function corpusBytes(name: string): Promise<Uint8Array> {
  return readFileSync(`${CORPUS}/${name}`)
}

export async function openCorpus(name = 'lo-report.docx'): Promise<EngineSession> {
  const module = await glue()
  const backend: EngineBackend = module.Session.open('document', name, readFileSync(`${CORPUS}/${name}`))
  return EngineSession.fromBackend(backend, 'document')
}
