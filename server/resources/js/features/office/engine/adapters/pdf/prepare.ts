import type { EngineSession } from '@/ui/editor/engine/session'
import { recordOf } from '@/ui/editor/model/formatState'
import { downloadBase64 } from './files'
import type { PdfView } from './types'

const EDITING = /^(annot|form|page|redact)\./
const ON_SELECTED_PAGES = new Set(['page.rotate', 'page.delete', 'page.extract'])
const AFTER_SELECTED_PAGE = new Set(['page.insertBlank', 'page.insertFrom'])

function download(session: EngineSession, params: unknown): unknown {
  const next = { pages: session.window<PdfView>({}).selectedPages, ...recordOf(params) }
  const done = recordOf(session.query('page.extract', next))
  if (typeof done.bytes === 'string') downloadBase64(done.bytes, 'extract.pdf')
  return next
}

export function prepareFor(session: EngineSession, now: () => number = () => Date.now()) {
  return (command: string, params: unknown): unknown => {
    if (command === 'page.extract') return download(session, params)
    if (!EDITING.test(command)) return params
    const next: Record<string, unknown> = { time: Math.floor(now() / 1000), ...recordOf(params) }
    const selected = session.window<PdfView>({}).selectedPages
    if (ON_SELECTED_PAGES.has(command) && next.pages === undefined) next.pages = selected
    if (AFTER_SELECTED_PAGE.has(command) && next.at === undefined) next.at = Math.max(-1, ...selected) + 1
    return next
  }
}
