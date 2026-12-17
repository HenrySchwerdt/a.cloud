import { existsSync, readFileSync } from 'node:fs'
import { EngineSession } from '@/ui/editor/engine/session'
import type { EngineBackend } from '@/ui/editor/engine/types'

const GENERATED = 'resources/js/generated/editor/pdf'

export const pdfWasmBuilt = existsSync(`${GENERATED}/acloud_editor_wasm_bg.wasm`)

export const FORM_PDF = 'tests/fixtures/pdf/form.pdf'

let ready: Promise<typeof import('../../../../../generated/editor/pdf/acloud_editor_wasm.js')> | null = null

async function glue() {
  ready ??= import('../../../../../generated/editor/pdf/acloud_editor_wasm.js').then((module) => {
    module.initSync({ module: readFileSync(`${GENERATED}/acloud_editor_wasm_bg.wasm`) })
    return module
  })
  return ready
}

export async function openPdf(path = FORM_PDF): Promise<EngineSession> {
  const module = await glue()
  const backend: EngineBackend = module.Session.open('pdf', 'form.pdf', new Uint8Array(readFileSync(path)))
  return EngineSession.fromBackend(backend, 'pdf')
}
