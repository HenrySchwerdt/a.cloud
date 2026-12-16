import { TextSelection, type EditorState, type Transaction } from 'prosemirror-state'
import { findKey, type FindState } from './findPlugin'

export function selectMatchTr(state: EditorState, find: FindState, index: number): Transaction | null {
  const match = find.matches[index]
  if (!match) return null
  const tr = state.tr.setMeta(findKey, { query: find.query, matchCase: find.matchCase, current: index })
  return tr.setSelection(TextSelection.create(tr.doc, match.from, match.to)).scrollIntoView()
}

export function replaceAllTr(state: EditorState, matches: readonly { from: number; to: number }[], replacement: string): Transaction {
  const tr = state.tr
  for (const match of [...matches].reverse()) tr.insertText(replacement, match.from, match.to)
  return tr
}
