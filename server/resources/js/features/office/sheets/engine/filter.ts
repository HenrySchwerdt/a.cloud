import type { AutoFilter, FilterColumn, FilterCondition } from '@/types/api'
import { parseRangeRef, rangeLabel, type Range } from './addr'
import { clampRange, lastRange } from './selection'
import { idOfRow, type SheetData } from './sheetData'
import type { SheetStore } from './SheetStore'
import { showValue } from './values'

export const CONDITION_OPS = ['contains', 'notContains', 'beginsWith', 'endsWith', 'equal', 'notEqual', 'greaterThan', 'greaterThanOrEqual', 'lessThan', 'lessThanOrEqual'] as const

export function filterRange(filter: AutoFilter): Range | null {
  return parseRangeRef(filter.range)
}

export function cellText(store: SheetStore, row: number, col: number): string {
  const cell = store.cellAt(row, col)
  const style = cell?.s === undefined ? undefined : store.state.styles[cell.s]
  return showValue(store.valueAt(row, col), style, store.state.locale).text
}

function toNumber(text: string): number | null {
  const parsed = Number(text.trim().replace(',', '.'))
  return text.trim() !== '' && Number.isFinite(parsed) ? parsed : null
}

export function conditionHolds(condition: FilterCondition, text: string, raw: unknown): boolean {
  const wanted = condition.value
  const left = text.toLowerCase()
  const right = wanted.toLowerCase()
  const number = typeof raw === 'number' ? raw : toNumber(text)
  const target = toNumber(wanted)
  switch (condition.op) {
    case 'contains': return left.includes(right)
    case 'notContains': return !left.includes(right)
    case 'beginsWith': return left.startsWith(right)
    case 'endsWith': return left.endsWith(right)
    case 'equal': return number !== null && target !== null ? number === target : left === right
    case 'notEqual': return number !== null && target !== null ? number !== target : left !== right
    default: {
      const compare = number !== null && target !== null ? number - target : left.localeCompare(right)
      if (condition.op === 'greaterThan') return compare > 0
      if (condition.op === 'greaterThanOrEqual') return compare >= 0
      if (condition.op === 'lessThan') return compare < 0
      return compare <= 0
    }
  }
}

function columnHolds(column: FilterColumn, text: string, raw: unknown): boolean {
  if (column.values) return column.values.includes(text)
  const results = (column.conditions ?? []).map((condition) => conditionHolds(condition, text, raw))
  if (!results.length) return true
  return column.all ? results.every(Boolean) : results.some(Boolean)
}

export function rowVisible(store: SheetStore, filter: AutoFilter, range: Range, row: number): boolean {
  return filter.columns.every((column) => columnHolds(column, cellText(store, row, range.left + column.col), store.valueAt(row, range.left + column.col)))
}

export function distinctValues(store: SheetStore, filter: AutoFilter, col: number, limit = 500): string[] {
  const range = filterRange(filter)
  if (!range) return []
  const seen = new Set<string>()
  for (let row = range.top + 1; row <= range.bottom && seen.size < limit; row++) seen.add(cellText(store, row, range.left + col))
  return [...seen].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
}

export function applyHidden(store: SheetStore, data: SheetData, filter: AutoFilter | null): SheetData {
  const range = filter ? filterRange(filter) : null
  const previous = data.autoFilter ? filterRange(data.autoFilter) : null
  let rows = data.rows
  const infos = { ...data.rowInfo }
  const touch = (row: number, hidden: boolean) => {
    const id = idOfRow(data, row)
    const info = { ...infos[id] }
    if (hidden) info.hidden = true
    else delete info.hidden
    infos[id] = info
    const height = info.height === undefined ? rows.base : Math.round(info.height * 96 / 72)
    rows = rows.with(row, hidden ? 0 : height)
  }
  if (previous) for (let row = previous.top + 1; row <= previous.bottom; row++) if (!range || row < range.top + 1 || row > range.bottom) touch(row, false)
  if (range && filter) for (let row = range.top + 1; row <= range.bottom; row++) touch(row, !rowVisible(store, filter, range, row))
  return { ...data, rows, rowInfo: infos, autoFilter: filter }
}

export function setFilter(store: SheetStore, filter: AutoFilter | null) {
  if (!store.state.writable) return
  store.replaceSheets(new Map([[store.state.activeId, applyHidden(store, store.sheet(), filter)]]))
}

export function region(store: SheetStore, row: number, col: number): Range {
  const range = { top: row, bottom: row, left: col, right: col }
  const { rowCount, colCount } = store.sheet()
  const any = (r1: number, r2: number, c1: number, c2: number) => {
    for (let r = r1; r <= r2; r++) for (let c = c1; c <= c2; c++) if (store.hasData(r, c)) return true
    return false
  }
  for (let grew = true; grew;) {
    grew = false
    if (range.top > 0 && any(range.top - 1, range.top - 1, Math.max(0, range.left - 1), range.right + 1)) { range.top -= 1; grew = true }
    if (range.bottom < rowCount - 1 && any(range.bottom + 1, range.bottom + 1, Math.max(0, range.left - 1), range.right + 1)) { range.bottom += 1; grew = true }
    if (range.left > 0 && any(range.top, range.bottom, range.left - 1, range.left - 1)) { range.left -= 1; grew = true }
    if (range.right < colCount - 1 && any(range.top, range.bottom, range.right + 1, range.right + 1)) { range.right += 1; grew = true }
  }
  return range
}

export function toggleFilter(store: SheetStore) {
  const data = store.sheet()
  if (data.autoFilter) {
    setFilter(store, null)
    return
  }
  const selected = lastRange(store.state.selection)
  const single = selected.top === selected.bottom && selected.left === selected.right
  const range = single ? region(store, selected.top, selected.left) : clampRange(selected, { rows: data.rowCount, cols: data.colCount })
  if (!store.hasData(range.top, range.left) && single) return
  setFilter(store, { range: rangeLabel(range), columns: [] })
}

export function setColumnFilter(store: SheetStore, col: number, column: FilterColumn | null) {
  const filter = store.sheet().autoFilter
  if (!filter) return
  const others = filter.columns.filter((entry) => entry.col !== col)
  setFilter(store, { ...filter, columns: column ? [...others, column].sort((a, b) => a.col - b.col) : others })
}

export function columnFilterOf(filter: AutoFilter | null, col: number): FilterColumn | null {
  return filter?.columns.find((column) => column.col === col) ?? null
}
