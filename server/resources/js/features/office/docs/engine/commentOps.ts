import { TextSelection } from 'prosemirror-state'
import { addCommentAnchors, commentTarget, removeCommentAnchors } from '../commands/comments'
import type { DocsEngine } from './DocsEngine'

export function selectionQuote(engine: DocsEngine): string {
  const { doc, selection } = engine.getState()
  const { from, to } = commentTarget(doc, selection.from, selection.to)
  return doc.textBetween(from, to, ' ').slice(0, 200)
}

export function addThread(engine: DocsEngine, text: string): string | null {
  const body = text.trim()
  if (body === '') return null
  const { doc, selection } = engine.getState()
  const target = commentTarget(doc, selection.from, selection.to)
  const id = engine.extras.nextCommentId()
  engine.exec(addCommentAnchors(id, target))
  engine.extras.addComment(id, body)
  return id
}

export function replyTo(engine: DocsEngine, parent: string, text: string): void {
  const body = text.trim()
  if (body !== '') engine.extras.addComment(engine.extras.nextCommentId(), body, parent)
}

export function deleteThread(engine: DocsEngine, id: string): void {
  const gone = engine.extras.removeThread(id)
  engine.exec(removeCommentAnchors(new Set(gone)))
}

export function jumpToComment(engine: DocsEngine, from: number): void {
  const view = engine.getView()
  if (!view) return
  const state = engine.getState()
  view.dispatch(state.tr.setSelection(TextSelection.near(state.doc.resolve(from))).scrollIntoView())
}
