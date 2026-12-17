import type { Chart } from '@/types/api'
import type { Axis } from './axis'
import { setCharts } from './charts'
import type { SheetStore } from './SheetStore'

export type ChartRect = { left: number; top: number; right: number; bottom: number }
export type Anchors = Pick<Chart, 'from' | 'to'>

const MIN_COLS = 2
const MIN_ROWS = 3

export function nearestIndex(axis: Axis, offset: number): number {
  const index = axis.indexAt(offset)
  return offset - axis.offset(index) > axis.size(index) / 2 ? index + 1 : index
}

export function anchorsFor(rows: Axis, cols: Axis, rect: ChartRect): Anchors {
  const from = { col: nearestIndex(cols, rect.left), row: nearestIndex(rows, rect.top) }
  const to = { col: Math.max(from.col + MIN_COLS, nearestIndex(cols, rect.right)), row: Math.max(from.row + MIN_ROWS, nearestIndex(rows, rect.bottom)) }
  return { from, to }
}

export function updateChart(store: SheetStore, id: string, change: Partial<Chart>) {
  setCharts(store, store.sheet().charts.map((chart) => (chart.id === id ? { ...chart, ...change } : chart)))
}

export function placeChart(store: SheetStore, id: string, anchors: Anchors) {
  const chart = store.sheet().charts.find((entry) => entry.id === id)
  if (!chart || JSON.stringify([chart.from, chart.to]) === JSON.stringify([anchors.from, anchors.to])) return
  updateChart(store, id, anchors)
}

function optional(text: string): string | undefined {
  return text.trim() === '' ? undefined : text
}

export function retitleChart(store: SheetStore, id: string, titles: { title: string; xTitle: string; yTitle: string }) {
  const chart = store.sheet().charts.find((entry) => entry.id === id)
  if (!chart) return
  const { title: _a, xTitle: _b, yTitle: _c, ...rest } = chart
  const title = optional(titles.title)
  const xTitle = optional(titles.xTitle)
  const yTitle = optional(titles.yTitle)
  const next: Chart = { ...rest, ...(title ? { title } : {}), ...(xTitle ? { xTitle } : {}), ...(yTitle ? { yTitle } : {}) }
  setCharts(store, store.sheet().charts.map((entry) => (entry.id === id ? next : entry)))
}
