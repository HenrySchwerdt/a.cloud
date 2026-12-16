import { EditorState, TextSelection } from 'prosemirror-state'
import { describe, expect, test } from 'vitest'
import { loadDocument } from '../model/load'
import type { DocumentModel } from '../wire'
import { isPainting, paintFormat, togglePaintFormat } from './paintFormat'

const model: DocumentModel = {
  kind: 'document',
  doc: {
    type: 'doc',
    content: [
      { type: 'paragraph', attrs: { id: 'a', align: 'center' }, content: [{ type: 'text', text: 'fett', marks: [{ type: 'bold' }, { type: 'textStyle', attrs: { color: '#ff0000' } }] }] },
      { type: 'paragraph', attrs: { id: 'b' }, content: [{ type: 'text', text: 'normal' }] },
    ],
  },
  styles: [],
  defaults: { fontFamily: 'Arial', fontSize: 11, paragraph: {} },
  page: { width: 595, height: 842, margin: { top: 72, right: 72, bottom: 72, left: 72 }, landscape: false },
  headers: [],
  comments: [],
  media: [],
}

function start(): EditorState {
  const result = loadDocument(model, (src) => src)
  if (!result.ok) throw new Error(result.reason)
  const state = EditorState.create({ doc: result.loaded.doc, plugins: [paintFormat] })
  return state.apply(state.tr.setSelection(TextSelection.create(state.doc, 2)))
}

describe('paint format', () => {
  test('copies the look of the cursor and applies it once to the next selection', () => {
    let state = start()
    togglePaintFormat(state, (tr) => {
      state = state.apply(tr)
    })
    expect(isPainting(state)).toBe(true)
    const second = state.doc.child(0).nodeSize + 1
    state = state.apply(state.tr.setSelection(TextSelection.create(state.doc, second, second + 6)))
    const target = state.doc.child(1)
    expect(target.attrs.align).toBe('center')
    expect(target.firstChild?.marks.map((mark) => mark.type.name).sort()).toEqual(['bold', 'textStyle'])
    expect(isPainting(state)).toBe(false)
  })

  test('toggling again cancels', () => {
    let state = start()
    const run = () =>
      togglePaintFormat(state, (tr) => {
        state = state.apply(tr)
      })
    run()
    run()
    expect(isPainting(state)).toBe(false)
  })
})
