import type { TextBody } from '@/types/api'
import { shapeOf } from '../model'
import { buildTable, deleteColumn, deleteRow, insertColumn, insertRow, isPlain, isTable, setCellFill, setCellText, updateTable, addToSlide, type TableShape } from '../ops/tableOps'
import { commitEditing, currentSlide } from './actions'
import type { SlidesStore } from './SlidesStore'

export type TableCommand = 'rowAbove' | 'rowBelow' | 'colLeft' | 'colRight' | 'rowDelete' | 'colDelete' | 'tableDelete'

export function insertTableOf(store: SlidesStore, rows: number, columns: number, label: string): void {
  commitEditing(store)
  const { model, currentId } = store.getState()
  const slide = currentSlide(store)
  if (!slide) return
  const shape = buildTable(model, slide, rows, columns, label)
  store.edit(addToSlide(model, currentId, shape), { selection: [shape.id], editing: null, cell: { row: 0, col: 0 } })
}

export function selectedTable(store: SlidesStore): TableShape | null {
  const { selection } = store.getState()
  const shape = selection.length === 1 ? shapeOf(currentSlide(store), selection[0] ?? '') : undefined
  return isTable(shape) ? shape : null
}

export function selectCell(store: SlidesStore, row: number, col: number): void {
  const current = store.getState().cell
  if (current?.row === row && current.col === col) return
  commitEditing(store)
  store.set({ cell: { row, col }, editing: null, editor: null })
}

export function canRestructure(store: SlidesStore): boolean {
  const table = selectedTable(store)
  return table !== null && store.getState().writable && isPlain(table)
}

export function tableCommand(store: SlidesStore, command: TableCommand): void {
  commitEditing(store)
  const table = selectedTable(store)
  const { model, currentId, cell } = store.getState()
  if (!table || !store.getState().writable) return
  if (command === 'tableDelete') return store.edit({ ...model, slides: model.slides.map((slide) => (slide.id === currentId ? { ...slide, shapes: slide.shapes.filter((shape) => shape.id !== table.id) } : slide)) }, { selection: [], cell: null, editing: null })
  if (!cell || !isPlain(table)) return
  const change = {
    rowAbove: () => insertRow(table, cell.row, false),
    rowBelow: () => insertRow(table, cell.row, true),
    colLeft: () => insertColumn(table, cell.col, false),
    colRight: () => insertColumn(table, cell.col, true),
    rowDelete: () => deleteRow(table, cell.row),
    colDelete: () => deleteColumn(table, cell.col),
  }[command]
  const next = change()
  const clamped = { row: Math.min(cell.row + (command === 'rowAbove' ? 1 : 0), next.rows.length - 1), col: Math.min(cell.col + (command === 'colLeft' ? 1 : 0), next.columns.length - 1) }
  store.edit(updateTable(model, currentId, table.id, () => next), { cell: clamped, editing: null, editor: null })
}

export function commitCell(store: SlidesStore, id: string, row: number, col: number, body: TextBody): void {
  const { model, currentId } = store.getState()
  store.edit(updateTable(model, currentId, id, (table) => setCellText(table, row, col, body)))
}

export function fillCell(store: SlidesStore, color: string | null): void {
  const table = selectedTable(store)
  const { model, currentId, cell } = store.getState()
  if (!table || !cell) return
  store.edit(updateTable(model, currentId, table.id, (shape) => setCellFill(shape, cell.row, cell.col, color)))
}

export function stepCell(store: SlidesStore, direction: 1 | -1): void {
  commitEditing(store)
  const table = selectedTable(store)
  const cell = store.getState().cell
  if (!table || !cell) return
  const total = table.rows.length * table.columns.length
  const index = cell.row * table.columns.length + cell.col + direction
  if (index < 0) return
  if (index >= total) {
    tableCommand(store, 'rowBelow')
    const grown = selectedTable(store)
    if (!grown) return
    store.set({ cell: { row: grown.rows.length - 1, col: 0 }, editing: grown.id })
    return
  }
  store.set({ cell: { row: Math.floor(index / table.columns.length), col: index % table.columns.length }, editing: table.id, editor: null })
}
