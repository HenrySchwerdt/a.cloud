import { MAX_COLUMNS, MAX_ROWS } from './addr'
import { beginEdit, cancelEdit, commitEdit, currentSuggestions, cycleReference, dismissSuggestions, insertLineBreak, moveSuggestion, takeSuggestion, toggleEditMode } from './editing'
import { removeChart } from './charts'
import { clearContents, fillSelection } from './editOps'
import { navigate, selectEverything } from './navigation'
import { lastRange, selectColumns, selectRows } from './selection'
import type { SheetStore } from './SheetStore'

export type KeyInfo = { key: string; shiftKey: boolean; ctrlKey: boolean; metaKey: boolean; altKey: boolean }
const NAVIGATION = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End', 'PageUp', 'PageDown'])
const ROW_HEIGHT = 21
const HEADER = 24

export function pageRows(store: SheetStore): number {
  return Math.max(1, Math.floor((store.state.viewport.height / store.state.zoom - HEADER) / ROW_HEIGHT) - 1)
}

export function editKeyDown(store: SheetStore, event: KeyInfo): 'handled' | 'default' {
  const edit = store.state.edit
  if (!edit) return 'default'
  const mod = event.ctrlKey || event.metaKey
  if (currentSuggestions(store)) {
    if (event.key === 'ArrowDown') { moveSuggestion(store, 1); return 'handled' }
    if (event.key === 'ArrowUp') { moveSuggestion(store, -1); return 'handled' }
    if ((event.key === 'Tab' || event.key === 'Enter') && !event.altKey) { takeSuggestion(store); return 'handled' }
    if (event.key === 'Escape') { dismissSuggestions(store); return 'handled' }
  }
  if (event.key === 'Enter' && event.altKey) { insertLineBreak(store); return 'handled' }
  if (event.key === 'Enter') { commitEdit(store, { key: 'Enter', shift: event.shiftKey }); return 'handled' }
  if (event.key === 'Tab') { commitEdit(store, { key: 'Tab', shift: event.shiftKey }); return 'handled' }
  if (event.key === 'Escape') { cancelEdit(store); return 'handled' }
  if (event.key === 'F2') { toggleEditMode(store); return 'handled' }
  if (event.key === 'F4') { cycleReference(store); return 'handled' }
  const arrow = event.key.startsWith('Arrow')
  if (arrow && edit.mode === 'enter' && !mod && !event.shiftKey && edit.source === 'cell') {
    commitEdit(store)
    navigate(store, event.key, { shift: false, mod: false }, pageRows(store))
    return 'handled'
  }
  return 'default'
}

export function gridKeyDown(store: SheetStore, event: KeyInfo): 'handled' | 'default' {
  const mod = event.ctrlKey || event.metaKey
  const key = event.key
  const chart = store.state.selectedChart
  if (chart && (key === 'Delete' || key === 'Backspace')) { removeChart(store, chart); store.set({ selectedChart: null }); return 'handled' }
  if (chart && key === 'Escape') { store.set({ selectedChart: null }); return 'handled' }
  if (key === 'Escape') {
    store.set({ marching: null }, true)
    return 'handled'
  }
  if (mod && key.toLowerCase() === 'a') { selectEverything(store); return 'handled' }
  if (mod && key.toLowerCase() === 'd') { fillSelection(store, 'down'); return 'handled' }
  if (mod && key.toLowerCase() === 'r') { fillSelection(store, 'right'); return 'handled' }
  if (mod && key === ' ') {
    const range = lastRange(store.state.selection)
    store.setSelection(selectColumns(range.left, range.right, false, store.state.selection))
    return 'handled'
  }
  if (!mod && key === ' ' && event.shiftKey) {
    const range = lastRange(store.state.selection)
    store.setSelection(selectRows(range.top, range.bottom, false, store.state.selection))
    return 'handled'
  }
  if (NAVIGATION.has(key)) {
    if (event.altKey) return 'default'
    navigate(store, key, { shift: event.shiftKey, mod }, pageRows(store))
    return 'handled'
  }
  if (key === 'Tab') {
    const origin = store.tabStart ?? store.state.selection.active
    store.setSelection(stepTab(store, event.shiftKey))
    store.tabStart = origin
    return 'handled'
  }
  if (key === 'Enter' || key === 'F2') {
    if (mod) return 'default'
    beginEdit(store, { source: 'cell', mode: 'edit' })
    return 'handled'
  }
  if (key === 'Delete' || key === 'Backspace') { clearContents(store); return 'handled' }
  return 'default'
}

function stepTab(store: SheetStore, reverse: boolean) {
  const { selection } = store.state
  const data = store.sheet()
  const range = lastRange(selection)
  const multi = range.top !== range.bottom || range.left !== range.right
  if (multi) return stepInsideTab(store, reverse)
  const col = Math.max(0, Math.min(data.colCount - 1, selection.active.col + (reverse ? -1 : 1)))
  const pos = { row: selection.active.row, col }
  return { ranges: [{ top: pos.row, bottom: pos.row, left: pos.col, right: pos.col }], anchor: pos, focus: pos, active: pos }
}

function stepInsideTab(store: SheetStore, reverse: boolean) {
  const { selection } = store.state
  const range = lastRange(selection)
  const right = Math.min(range.right, store.sheet().colCount - 1)
  const bottom = Math.min(range.bottom, store.sheet().rowCount - 1)
  let { row, col } = selection.active
  col += reverse ? -1 : 1
  if (col > right) { col = range.left; row += 1 }
  if (col < range.left) { col = right; row -= 1 }
  if (row > bottom) row = range.top
  if (row < range.top) row = bottom
  return { ...selection, active: { row, col } }
}

export const SHEET_LIMITS = { rows: MAX_ROWS, cols: MAX_COLUMNS }
