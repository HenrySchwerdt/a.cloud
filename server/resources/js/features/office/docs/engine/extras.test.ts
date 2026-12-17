import { EditorState } from 'prosemirror-state'
import { history, redo, undo } from 'prosemirror-history'
import { describe, expect, test } from 'vitest'
import { addCommentAnchors, commentRanges, commentTarget, removeCommentAnchors } from '../commands/comments'
import { loadDocument } from '../model/load'
import { loadHeaderNode, pickHeader } from '../model/headerDoc'
import { serializeNode } from '../model/serialize'
import type { DocComment, DocumentModel } from '../wire'
import { Extras } from './Extras'

const model: DocumentModel = {
  kind: 'document',
  doc: { type: 'doc', content: [{ type: 'paragraph', attrs: { id: 'p1' }, content: [{ type: 'text', text: 'Hello brave world' }] }] },
  styles: [],
  defaults: { fontFamily: 'Arial', fontSize: 11, paragraph: {} },
  page: { width: 595, height: 842, margin: { top: 72, right: 72, bottom: 72, left: 72 }, landscape: false },
  headers: [],
  comments: [],
  media: [],
}

function loaded() {
  const result = loadDocument(model, (src) => src)
  if (!result.ok) throw new Error(result.reason)
  return result.loaded
}

describe('comment anchors', () => {
  test('wrap the selected word, report their range and vanish with the thread', () => {
    const { doc } = loaded()
    const target = commentTarget(doc, 9, 9)
    expect(doc.textBetween(target.from, target.to)).toBe('brave')
    let state = EditorState.create({ doc })
    addCommentAnchors('4', target)(state, (tr) => (state = state.apply(tr)))
    const range = commentRanges(state.doc).get('4')
    expect(range && state.doc.textBetween(range.from, range.to)).toBe('brave')
    removeCommentAnchors(new Set(['4']))(state, (tr) => (state = state.apply(tr)))
    expect(commentRanges(state.doc).size).toBe(0)
    expect(state.doc.textContent).toBe('Hello brave world')
  })
})

describe('headers and comments state', () => {
  test('threads number upward, replies and resolution follow the thread, delete removes replies', () => {
    let changes = 0
    let list: DocComment[] = []
    const store = { get: () => list, set: (next: DocComment[]) => ((list = next), (changes += 1)) }
    const extras = new Extras({ headers: [] }, () => undefined, store, () => undefined)
    extras.author = 'Ada Admin'
    extras.addComment(extras.nextCommentId(), 'First')
    extras.addComment(extras.nextCommentId(), 'Reply', '0')
    expect(extras.getComments().map((item) => item.id)).toEqual(['0', '1'])
    extras.setResolved('0', true)
    expect(extras.getComments().every((item) => item.resolved)).toBe(true)
    expect(extras.getComments()[0]?.author).toBe('Ada Admin')
    expect(extras.removeThread('0')).toEqual(['0', '1'])
    expect(extras.getComments()).toHaveLength(0)
    expect(changes).toBe(4)
  })

  test('a different first page adds first-page header and footer and picks them for page one only', () => {
    const extras = new Extras({ headers: [] }, () => undefined, { get: () => [], set: () => undefined }, () => undefined)
    extras.ensure('header', 'default')
    extras.setDifferentFirstPage(true)
    const headers = extras.getHeaders()
    expect(pickHeader(headers, 'header', 0)?.variant).toBe('first')
    expect(pickHeader(headers, 'header', 1)?.variant).toBe('default')
    extras.setDifferentFirstPage(false)
    expect(pickHeader(extras.getHeaders(), 'header', 0)?.variant).toBe('default')
  })

  test('a header with a page number field loads and saves unchanged', () => {
    const { schema } = loaded()
    const doc = { type: 'doc', content: [{ type: 'paragraph', attrs: { id: 'h1', align: 'center' }, content: [{ type: 'text', text: 'Page ' }, { type: 'field', attrs: { field: 'PAGE', text: '1' } }] }] }
    const node = loadHeaderNode(schema, doc)
    expect(node).not.toBeNull()
    const saved = node ? serializeNode(node) : null
    expect(saved?.content?.[0]?.content?.[1]).toEqual({ type: 'field', attrs: { field: 'PAGE', text: '1', ref: null } })
  })
})

describe('comment changes in the undo stack', () => {
  test('undo brings back the earlier comment list and redo the later one', () => {
    let state = EditorState.create({ doc: loaded().doc, plugins: [history()] })
    const comment: DocComment = { id: '1', author: 'Ada', date: null, doc: { type: 'doc' }, resolved: false }
    state = state.apply(state.tr.setDocAttribute('comments', [comment]))
    expect(state.doc.attrs.comments).toHaveLength(1)
    undo(state, (tr) => (state = state.apply(tr)))
    expect(state.doc.attrs.comments).toHaveLength(0)
    redo(state, (tr) => (state = state.apply(tr)))
    expect(state.doc.attrs.comments).toHaveLength(1)
  })
})
