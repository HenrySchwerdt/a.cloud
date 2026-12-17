import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, test } from 'vitest'
import type { AdapterContext } from '@/ui/editor/adapter'
import { windowOf } from '../realKind'
import { openSheet, sheetWasmBuilt } from './realSheet'
import { Status } from './Status'

describe.skipIf(!sheetWasmBuilt)('the status bar of a workbook', () => {
  test('shows the sheet, the selection and count, sum and average of the numbers in it', async () => {
    const session = await openSheet()
    await session.run('selection.set', { range: 'B2:C3' })
    await windowOf(session, { rows: 1, cols: 1 })
    const context: AdapterContext = { session, readOnly: false, collab: false, format: {}, viewport: { zoom: 1, css: 1, box: { top: 0, left: 0, width: 0, height: 0 }, page: 1 } }
    const html = renderToStaticMarkup(<Status {...context} />)
    expect(html).toContain('>book<')
    expect(html).toContain('B2:C3')
    expect(html).toContain('Count: 4')
    expect(html).toContain('Sum: 14.75')
    expect(html).toContain('Average: 3.6875')
    await session.run('selection.set', { range: 'A1' })
    await windowOf(session, { rows: 1, cols: 1 })
    expect(renderToStaticMarkup(<Status {...context} />)).not.toContain('Sum')
  })
})
