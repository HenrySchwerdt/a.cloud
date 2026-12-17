import { Node as PmNode } from 'prosemirror-model'
import { describe, expect, test } from 'vitest'
import { loadDocument } from '../model/load'
import { currentIndex, findMatches } from './search'
import type { DocumentModel } from '../wire'

function docOf(text: string[]): PmNode {
  const model: DocumentModel = {
    kind: 'document',
    doc: { type: 'doc', content: text.map((value, index) => ({ type: 'paragraph', attrs: { id: `p${index}` }, content: [{ type: 'text', text: value.slice(0, 3) }, ...(value.length > 3 ? [{ type: 'text', text: value.slice(3), marks: [{ type: 'bold' }] }] : [])] })) },
    styles: [],
    defaults: { fontFamily: 'Arial', fontSize: 11, paragraph: {} },
    page: { width: 595, height: 842, margin: { top: 72, right: 72, bottom: 72, left: 72 }, landscape: false },
    headers: [],
    comments: [],
    media: [],
  }
  const result = loadDocument(model, (src) => src)
  if (!result.ok) throw new Error(result.reason)
  return result.loaded.doc
}

describe('findMatches', () => {
  test('finds matches across formatting boundaries', () => {
    const doc = docOf(['Haus und Hausmeister'])
    const matches = findMatches(doc, 'haus', false)
    expect(matches).toHaveLength(2)
    expect(doc.textBetween(matches[1]?.from ?? 0, matches[1]?.to ?? 0)).toBe('Haus')
  })

  test('respects case when asked', () => {
    expect(findMatches(docOf(['Haus haus']), 'Haus', true)).toHaveLength(1)
  })

  test('treats the query literally', () => {
    expect(findMatches(docOf(['a.c abc']), 'a.c', false)).toHaveLength(1)
  })

  test('does not match across paragraphs and handles an empty query', () => {
    expect(findMatches(docOf(['ab', 'cd']), 'bc', false)).toHaveLength(0)
    expect(findMatches(docOf(['ab']), '', false)).toEqual([])
  })

  test('picks the first match at or after the cursor', () => {
    const matches = [{ from: 2, to: 4 }, { from: 10, to: 12 }]
    expect(currentIndex(matches, 5)).toBe(1)
    expect(currentIndex(matches, 50)).toBe(0)
  })
})

describe('whole word', () => {
  test('skips matches inside longer words and keeps umlauts as letters', () => {
    expect(findMatches(docOf(['Haus Hausmeister Vorhaus Haus.']), 'Haus', true, true)).toHaveLength(2)
    expect(findMatches(docOf(['Maß Maßnahme']), 'Maß', true, true)).toHaveLength(1)
    expect(findMatches(docOf(['Haus Hausmeister']), 'Haus', true, false)).toHaveLength(2)
  })
})
