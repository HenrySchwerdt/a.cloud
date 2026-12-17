import { posKey, rangeLabel, refLabel, type Range } from './addr'
import { translate } from '@/i18n'
import { inputAllowed, validationAt } from './validation'
import { editText, parseInput } from './cellInput'
import { cycleAt } from './formula'
import { acceptSuggestion, suggest } from './suggest'
import { afterCommit } from './navigation'
import type { SheetStore } from './SheetStore'
import type { EditSource } from './state'

function allowedByValidation(store: SheetStore, row: number, col: number, text: string, sheetId: string): boolean {
  const data = store.state.data.get(sheetId)
  const rule = data ? validationAt(data, row, col) : null
  if (!rule || text.startsWith('=') || inputAllowed(store, rule, text)) return true
  store.notify(rule.error ?? translate(store.state.locale, 'sheets.dv.rejected', { cell: refLabel(row, col) }))
  return rule.errorStyle === 'warning' || rule.errorStyle === 'information'
}

const POINT_AFTER = '=(,;+-*/^&<>:%'

export function canPoint(text: string, caret: number, pointAt: { start: number; end: number } | null): boolean {
  if (!text.startsWith('=')) return false
  if (pointAt && caret === pointAt.end) return true
  const before = text.slice(0, caret).trimEnd()
  const last = before[before.length - 1]
  return last !== undefined && POINT_AFTER.includes(last)
}

export function beginEdit(store: SheetStore, options: { source: EditSource; mode: 'enter' | 'edit'; text?: string }) {
  const { selection, activeId, locale } = store.state
  if (!store.state.writable || store.state.edit) return
  const pos = selection.active
  const text = options.text ?? editText(store.cellAt(pos.row, pos.col), locale)
  store.setEdit({ pos, sheetId: activeId, text, selStart: text.length, selEnd: text.length, source: options.source, mode: options.mode, pointAt: null, suggestIndex: 0, suggestOff: false })
}

export function setEditText(store: SheetStore, text: string, selStart: number, selEnd: number) {
  const edit = store.state.edit
  if (!edit) return
  store.setEdit({ ...edit, text, selStart, selEnd, pointAt: null, suggestIndex: 0, suggestOff: false })
}

export function setEditCaret(store: SheetStore, selStart: number, selEnd: number) {
  const edit = store.state.edit
  if (!edit || (edit.selStart === selStart && edit.selEnd === selEnd)) return
  const keep = edit.pointAt && selStart === edit.pointAt.end && selEnd === edit.pointAt.end ? edit.pointAt : null
  store.setEdit({ ...edit, selStart, selEnd, pointAt: keep })
}

export function toggleEditMode(store: SheetStore) {
  const edit = store.state.edit
  if (edit) store.setEdit({ ...edit, mode: edit.mode === 'enter' ? 'edit' : 'enter' })
}

export function commitEdit(store: SheetStore, then?: { key: 'Enter' | 'Tab'; shift: boolean }) {
  const edit = store.state.edit
  if (!edit) return
  store.setEdit(null)
  const key = posKey(edit.pos.row, edit.pos.col)
  const previous = store.cellAt(edit.pos.row, edit.pos.col, edit.sheetId)
  if (edit.text !== editText(previous, store.state.locale)) {
    if (!allowedByValidation(store, edit.pos.row, edit.pos.col, edit.text, edit.sheetId)) return
    store.commit(new Map([[key, parseInput(edit.text, store.state.locale, previous)]]), true, edit.sheetId)
  }
  if (then) afterCommit(store, then.key, then.shift)
}

export function cancelEdit(store: SheetStore) {
  store.setEdit(null)
}

export function pointRange(store: SheetStore, range: Range, extend: boolean): boolean {
  const edit = store.state.edit
  if (!edit || !canPoint(edit.text, edit.selStart, edit.pointAt)) return false
  const label = rangeLabel(range)
  const start = edit.pointAt && (extend || edit.pointAt.end === edit.selStart) ? edit.pointAt.start : edit.selStart
  const end = edit.pointAt && (extend || edit.pointAt.end === edit.selStart) ? edit.pointAt.end : edit.selStart
  const text = edit.text.slice(0, start) + label + edit.text.slice(end)
  const caret = start + label.length
  store.setEdit({ ...edit, text, selStart: caret, selEnd: caret, pointAt: { start, end: caret } })
  return true
}

export function cycleReference(store: SheetStore) {
  const edit = store.state.edit
  if (!edit) return
  const cycled = cycleAt(edit.text, edit.selStart)
  if (cycled) store.setEdit({ ...edit, text: cycled.text, selStart: cycled.start, selEnd: cycled.end, pointAt: null })
}

export function insertLineBreak(store: SheetStore) {
  const edit = store.state.edit
  if (!edit) return
  const text = `${edit.text.slice(0, edit.selStart)}\n${edit.text.slice(edit.selEnd)}`
  const caret = edit.selStart + 1
  store.setEdit({ ...edit, text, selStart: caret, selEnd: caret, pointAt: null })
}

export function currentSuggestions(store: SheetStore) {
  const edit = store.state.edit
  if (!edit || edit.suggestOff || edit.selStart !== edit.selEnd) return null
  return suggest(edit.text, edit.selStart, store.state.locale)
}

export function moveSuggestion(store: SheetStore, delta: number) {
  const edit = store.state.edit
  const result = currentSuggestions(store)
  if (!edit || !result) return
  const count = result.items.length
  store.setEdit({ ...edit, suggestIndex: (edit.suggestIndex + delta + count) % count })
}

export function takeSuggestion(store: SheetStore, index?: number): boolean {
  const edit = store.state.edit
  const result = currentSuggestions(store)
  if (!edit || !result) return false
  const next = acceptSuggestion(edit.text, result, index ?? edit.suggestIndex, edit.selStart, store.state.locale)
  store.setEdit({ ...edit, text: next.text, selStart: next.caret, selEnd: next.caret, pointAt: null, suggestIndex: 0, suggestOff: false })
  return true
}

export function dismissSuggestions(store: SheetStore) {
  const edit = store.state.edit
  if (edit) store.setEdit({ ...edit, suggestOff: true })
}
