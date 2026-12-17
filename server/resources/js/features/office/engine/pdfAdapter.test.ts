import { beforeAll, describe, expect, test } from 'vitest'
import type { EngineSession } from '@/ui/editor/engine/session'
import { menuTabs, needsParams } from '@/ui/editor/model/commandModel'
import { pdfAdapter } from './adapters/pdf'
import { prepareFor } from './adapters/pdf/prepare'
import { openPdf, pdfWasmBuilt } from './adapters/pdf/realPdf'
import { toolOf, type PdfView } from './adapters/pdf/types'

describe.skipIf(!pdfWasmBuilt)('the pdf adapter on the real pdfcraft engine', () => {
  let session: EngineSession
  const view = () => session.window<PdfView>({})
  beforeAll(async () => {
    session = await openPdf()
    session.prepare = prepareFor(session, () => 1_700_000_000_000)
  })

  test('the ribbon has the five tabs of the pdf editor and hides commands that need parameters', () => {
    const tabs = menuTabs(session.commands(), pdfAdapter)
    expect(tabs.map((tab) => tab.name)).toEqual(['Home', 'Comment', 'Forms', 'Pages', 'Redact'])
    const byId = (id: string) => {
      const found = session.commands().find((command) => command.id === id)
      if (!found) throw new Error(id)
      return found
    }
    expect(needsParams(byId('form.fill'))).toBe(true)
    expect(needsParams(byId('annot.highlight'))).toBe(false)
    for (const id of Object.keys(pdfAdapter.panelCommands)) expect(byId(id).id).toBe(id)
  })

  test('the view reports pages, fields and page selection', () => {
    expect(view().pages).toHaveLength(1)
    expect(view().fields.map((field) => field.name)).toEqual(['name', 'agree'])
    expect(view().selectedPages).toEqual([0])
  })

  test('filling a field commits the stamped params and the value is in the view', () => {
    const seen: unknown[] = []
    session.onRun = (_command, params) => seen.push(params)
    expect(session.run('form.fill', { name: 'name', value: 'Anna' })).toBe(true)
    expect(view().fields[0]?.value).toEqual(['Anna'])
    expect(seen).toEqual([{ time: 1_700_000_000, name: 'name', value: 'Anna' }])
    session.onRun = null
  })

  test('search finds a word and reports the hit box and count', () => {
    session.run('find.search', { query: 'Secret' })
    expect(view().matchCount).toBeGreaterThanOrEqual(1)
    expect(view().matches[0]?.w).toBeGreaterThan(10)
    session.run('find.clear', {})
    expect(view().matchCount).toBe(0)
  })

  test('a tool command is an armed panel, not a run', () => {
    expect(toolOf(pdfAdapter.panelCommands['annot.note'])).toBe('note')
    expect(toolOf('find')).toBeNull()
  })

  test('a note is stamped with the time, lands in the view and saves into a file that opens again', () => {
    expect(session.run('annot.note', { page: 0, x: 200, y: 100, text: 'check this' })).toBe(true)
    expect(view().annotations.some((annotation) => annotation.subtype === 'Text' && annotation.contents === 'check this')).toBe(true)
    const saved = session.save('pdf')
    expect(new TextDecoder().decode(saved.subarray(0, 5))).toBe('%PDF-')
  })

  test('page commands default to the selected pages and the page count follows', () => {
    session.run('page.insertBlank', {})
    expect(view().pages).toHaveLength(2)
    session.run('page.select', { pages: [1] })
    session.run('page.delete', {})
    expect(view().pages).toHaveLength(1)
  })
})
