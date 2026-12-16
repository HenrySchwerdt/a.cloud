import { describe, expect, test } from 'vitest'
import { findIdFixes } from '../plugins/uniqueIds'
import { loadDocument } from './load'
import { serializeDocument } from './serialize'
import type { DocumentModel } from '../wire'

const model: DocumentModel = {
  kind: 'document',
  doc: {
    type: 'doc',
    content: [
      { type: 'heading', attrs: { id: 'b1', level: 1 }, content: [{ type: 'text', text: 'Titel', marks: [{ type: 'bold' }] }] },
      { type: 'paragraph', attrs: { id: 'b2', align: 'justify', list: { numId: 3, level: 0, kind: 'ordered', format: 'decimal', text: '%1.' } }, content: [{ type: 'text', text: 'Eins' }, { type: 'hardBreak' }, { type: 'text', text: 'zwei', marks: [{ type: 'textStyle', attrs: { color: '#ff0000', fontSize: 14 } }] }] },
      { type: 'opaqueBlock', attrs: { id: 'b3', label: 'Diagramm', ref: 'x1' } },
      { type: 'table', attrs: { id: 't1', widths: [100, 100] }, content: [{ type: 'tableRow', attrs: { id: 't1.r1' }, content: [{ type: 'tableCell', attrs: { id: 't1.r1.c1', colspan: 1, rowspan: 1 }, content: [{ type: 'paragraph', attrs: { id: 'b4' } }] }] }] },
    ],
  },
  styles: [],
  defaults: { fontFamily: 'Arial', fontSize: 11, paragraph: {} },
  page: { width: 595, height: 842, margin: { top: 72, right: 72, bottom: 72, left: 72 }, landscape: false },
  headers: [],
  comments: [],
  media: [],
}

const media = (src: string) => src

describe('document model', () => {
  test('keeps opaque blocks, refs and list attributes through a round trip', () => {
    const result = loadDocument(model, media)
    if (!result.ok) throw new Error(result.reason)
    const { loaded } = result
    const back = serializeDocument(loaded.doc, loaded)
    const opaque = back.doc.content?.find((node) => node.type === 'opaqueBlock')
    expect(opaque?.attrs).toMatchObject({ id: 'b3', label: 'Diagramm', ref: 'x1' })
    const item = back.doc.content?.[1]
    expect(item?.attrs?.list).toMatchObject({ numId: 3, kind: 'ordered' })
    expect(item?.content?.[2]?.marks?.[0]).toEqual({ type: 'textStyle', attrs: { color: '#ff0000', fontFamily: null, fontSize: 14 } })
  })

  test('never writes editor-only attributes', () => {
    const result = loadDocument(model, media)
    if (!result.ok) throw new Error(result.reason)
    const back = serializeDocument(result.loaded.doc, result.loaded)
    const cell = back.doc.content?.[3]?.content?.[0]?.content?.[0]
    expect(cell?.attrs).not.toHaveProperty('colwidth')
  })

  test('refuses a document with unknown node types instead of dropping them', () => {
    const broken: DocumentModel = { ...model, doc: { type: 'doc', content: [{ type: 'mysteryBlock' }] } }
    expect(loadDocument(broken, media).ok).toBe(false)
  })

  test('finds missing and duplicate ids', () => {
    const result = loadDocument(
      { ...model, doc: { type: 'doc', content: [{ type: 'paragraph', attrs: { id: 'a' } }, { type: 'paragraph', attrs: { id: 'a' } }, { type: 'paragraph' }] } },
      media,
    )
    if (!result.ok) throw new Error(result.reason)
    let counter = 0
    const fixes = findIdFixes(result.loaded.doc, () => `n_${counter++}`)
    expect(fixes.map((fix) => fix.id)).toEqual(['n_0', 'n_1'])
  })
})
