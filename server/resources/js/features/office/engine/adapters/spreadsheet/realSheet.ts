import { existsSync, readFileSync } from 'node:fs'
import { EngineSession } from '@/ui/editor/engine/session'
import type { EngineBackend } from '@/ui/editor/engine/types'

const GENERATED = 'resources/js/generated/editor/spreadsheet'

export const sheetWasmBuilt = existsSync(`${GENERATED}/acloud_editor_wasm_bg.wasm`)

export const CSV = 'Item,Qty,Price,Total\nPen,4,1.5,\nInk,2,7.25,\n,,,\n'

const FORMULAS: readonly (readonly [string, string])[] = [['D2', '=B2*C2'], ['D3', '=B3*C3'], ['D4', '=SUM(D2:D3)']]

let ready: Promise<typeof import('../../../../../generated/editor/spreadsheet/acloud_editor_wasm.js')> | null = null

async function glue() {
  ready ??= import('../../../../../generated/editor/spreadsheet/acloud_editor_wasm.js').then((module) => {
    module.initSync({ module: readFileSync(`${GENERATED}/acloud_editor_wasm_bg.wasm`) })
    return module
  })
  return ready
}

export async function openSheet(name = 'book.csv', text: string | Uint8Array = CSV): Promise<EngineSession> {
  const module = await glue()
  const backend: EngineBackend = module.Session.open('spreadsheet', name, typeof text === 'string' ? new TextEncoder().encode(text) : text)
  const session = EngineSession.fromBackend(backend, 'spreadsheet')
  if (text === CSV) for (const [cell, input] of FORMULAS) session.run('cell.set', { cell, input })
  return session
}

export async function workbookBytes(): Promise<Uint8Array> {
  const session = await openSheet()
  return session.save('xlsx')
}
