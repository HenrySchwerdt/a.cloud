import type { Chart } from '@/types/api'
import { columnLabel, parseRangeRef, type Range } from './addr'
import { cellText, region } from './filter'
import { lastRange } from './selection'
import { quoteSheet } from './sheetRefs'
import type { SheetStore } from './SheetStore'

export type ChartData = { categories: string[]; series: { name: string; values: (number | null)[] }[] }

const WIDTH = 8
const HEIGHT = 15

function locate(store: SheetStore, ref: string): { sheetId: string; range: Range } | null {
  const bang = ref.lastIndexOf('!')
  const name = bang < 0 ? store.state.sheets.find((sheet) => sheet.id === store.state.activeId)?.name : ref.slice(0, bang).replace(/^'|'$/g, '').replace(/''/g, "'")
  const sheet = store.state.sheets.find((entry) => entry.name.toLowerCase() === name?.toLowerCase())
  const range = parseRangeRef(ref.slice(bang + 1))
  return sheet && range ? { sheetId: sheet.id, range } : null
}

function cellsOf(store: SheetStore, ref: string): { row: number; col: number; sheetId: string }[] {
  const found = locate(store, ref)
  if (!found) return []
  const out: { row: number; col: number; sheetId: string }[] = []
  for (let row = found.range.top; row <= found.range.bottom; row++) for (let col = found.range.left; col <= found.range.right; col++) out.push({ row, col, sheetId: found.sheetId })
  return out
}

export function chartData(store: SheetStore, chart: Chart): ChartData {
  const series = chart.series.map((entry, index) => ({
    name: entry.name ?? `${index + 1}`,
    values: cellsOf(store, entry.values).map((at) => {
      const value = store.valueAt(at.row, at.col, at.sheetId)
      return typeof value === 'number' ? value : null
    }),
  }))
  const count = Math.max(0, ...series.map((entry) => entry.values.length))
  const named = chart.categories ? cellsOf(store, chart.categories).map((at) => {
    const value = store.valueAt(at.row, at.col, at.sheetId)
    return value === null ? '' : typeof value === 'object' ? value.error : String(value)
  }) : []
  return { categories: Array.from({ length: count }, (_, index) => named[index] ?? String(index + 1)), series }
}

function absolute(range: Range): string {
  return `$${columnLabel(range.left)}$${range.top + 1}${range.top === range.bottom && range.left === range.right ? '' : `:$${columnLabel(range.right)}$${range.bottom + 1}`}`
}

function numeric(store: SheetStore, range: Range, col: number): boolean {
  let any = false
  for (let row = range.top; row <= range.bottom; row++) {
    const value = store.valueAt(row, col)
    if (value === null) continue
    if (typeof value !== 'number') return false
    any = true
  }
  return any
}

export function insertChart(store: SheetStore, kind: 'bar' | 'line'): boolean {
  if (!store.state.writable) return false
  const selected = lastRange(store.state.selection)
  const single = selected.top === selected.bottom && selected.left === selected.right
  const area = single ? region(store, selected.top, selected.left) : selected
  const header = typeof store.valueAt(area.top, area.left + (area.right > area.left ? 1 : 0)) === 'string'
  const body: Range = { ...area, top: area.top + (header ? 1 : 0) }
  if (body.bottom < body.top) return false
  const textFirst = area.right > area.left && !numeric(store, body, area.left)
  const first = area.left + (textFirst ? 1 : 0)
  const sheet = quoteSheet(store.state.sheets.find((entry) => entry.id === store.state.activeId)?.name ?? '')
  const columns = Array.from({ length: area.right - first + 1 }, (_, index) => first + index).filter((col) => numeric(store, body, col))
  if (!columns.length) return false
  const chart: Chart = {
    id: `new-${Date.now().toString(36)}`, kind,
    categories: textFirst ? `${sheet}!${absolute({ ...body, right: area.left })}` : undefined,
    series: columns.map((col) => ({ ...(header ? { name: cellText(store, area.top, col) } : {}), values: `${sheet}!${absolute({ ...body, left: col, right: col })}` })),
    from: { col: area.right + 2, row: area.top }, to: { col: area.right + 2 + WIDTH, row: area.top + HEIGHT },
  }
  setCharts(store, [...store.sheet().charts, chart])
  return true
}

export function setCharts(store: SheetStore, charts: readonly Chart[]) {
  const data = store.sheet()
  store.replaceSheets(new Map([[data.id, { ...data, charts }]]))
}

export function removeChart(store: SheetStore, id: string) {
  setCharts(store, store.sheet().charts.filter((chart) => chart.id !== id))
}

export function retypeChart(store: SheetStore, id: string, kind: 'bar' | 'line') {
  setCharts(store, store.sheet().charts.map((chart) => (chart.id === id ? { ...chart, kind } : chart)))
}
