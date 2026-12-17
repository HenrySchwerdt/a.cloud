import { useSyncExternalStore } from 'react'
import type { Chart } from '@/types/api'
import { ContextMenu, type MenuEntry } from '@/ui/Menu'
import { useT } from '@/i18n'
import { chartData, removeChart, retypeChart, type ChartData } from '../engine/charts'
import type { SheetStore } from '../engine/SheetStore'
import { cellRect, layoutOf, HEADER_H, HEADER_W } from '../grid/geometry'
import { ChartBarIcon, ChartLineIcon, Trash2Icon } from 'lucide-react'

const COLORS = ['var(--c-chart-1)', 'var(--c-chart-2)', 'var(--c-chart-3)', 'var(--muted-foreground)']
const PAD = { left: 40, right: 12, top: 32, bottom: 28 }

function Plot({ chart, data, width, height }: { chart: Chart; data: ChartData; width: number; height: number }) {
  const values = data.series.flatMap((series) => series.values.filter((value): value is number => value !== null))
  const max = Math.max(0, ...values)
  const min = Math.min(0, ...values)
  const span = max - min || 1
  const plotW = Math.max(1, width - PAD.left - PAD.right)
  const plotH = Math.max(1, height - PAD.top - PAD.bottom)
  const count = Math.max(1, data.categories.length)
  const y = (value: number) => PAD.top + plotH - ((value - min) / span) * plotH
  const slot = plotW / count
  const bar = Math.max(2, (slot * 0.7) / Math.max(1, data.series.length))
  return (
    <svg width={width} height={height} role="img" aria-label={chart.title ?? chart.kind} className="block text-foreground">
      {chart.title && <text x={width / 2} y={18} textAnchor="middle" className="fill-current text-sm font-medium">{chart.title}</text>}
      <line x1={PAD.left} x2={width - PAD.right} y1={y(0)} y2={y(0)} className="stroke-border" />
      <line x1={PAD.left} x2={PAD.left} y1={PAD.top} y2={PAD.top + plotH} className="stroke-border" />
      <text x={PAD.left - 4} y={PAD.top + 4} textAnchor="end" className="fill-muted-foreground text-xs">{Math.round(max * 100) / 100}</text>
      <text x={PAD.left - 4} y={PAD.top + plotH} textAnchor="end" className="fill-muted-foreground text-xs">{Math.round(min * 100) / 100}</text>
      {data.categories.map((name, index) => (index % Math.ceil(count / Math.max(1, plotW / 48)) === 0
        ? <text key={index} x={PAD.left + slot * (index + 0.5)} y={height - 10} textAnchor="middle" className="fill-muted-foreground text-xs">{name}</text> : null))}
      {data.series.map((series, s) => chart.kind === 'line' ? (
        <polyline key={s} fill="none" strokeWidth={2} stroke={COLORS[s % COLORS.length]}
          points={series.values.flatMap((value, i) => (value === null ? [] : [`${PAD.left + slot * (i + 0.5)},${y(value)}`])).join(' ')} />
      ) : series.values.map((value, i) => value === null ? null : (
        <rect key={`${s}:${i}`} x={PAD.left + slot * i + slot * 0.15 + s * bar} y={Math.min(y(value), y(0))} width={bar} height={Math.abs(y(value) - y(0))} fill={COLORS[s % COLORS.length]} />
      )))}
    </svg>
  )
}

export function ChartLayer({ store }: { store: SheetStore }) {
  const t = useT()
  const state = useSyncExternalStore(store.subscribePaint, () => store.state)
  const data = state.data.get(state.activeId)
  if (!data || !data.charts.length) return null
  const layout = layoutOf(state, data)
  const zoom = state.zoom
  const entries = (chart: Chart): MenuEntry[] => [
    { id: 'bar', label: t('sheets.chart.bar'), icon: ChartBarIcon, checked: chart.kind === 'bar', onSelect: () => retypeChart(store, chart.id, 'bar') },
    { id: 'line', label: t('sheets.chart.line'), icon: ChartLineIcon, checked: chart.kind === 'line', onSelect: () => retypeChart(store, chart.id, 'line') },
    { kind: 'separator', id: 'sep' },
    { id: 'delete', label: t('sheets.chart.delete'), icon: Trash2Icon, danger: true, onSelect: () => removeChart(store, chart.id) },
  ]
  return (
    <div className="pointer-events-none absolute overflow-hidden" style={{ left: HEADER_W * zoom, top: HEADER_H * zoom, width: Math.max(0, state.viewport.width - HEADER_W * zoom), height: Math.max(0, state.viewport.height - HEADER_H * zoom) }}>
      {data.charts.map((chart) => {
        const from = cellRect(layout, chart.from.row, chart.from.col)
        const to = cellRect(layout, chart.to.row, chart.to.col)
        if (!from || !to) return null
        const width = (to.x - from.x) * zoom
        const height = (to.y - from.y) * zoom
        if (width < 40 || height < 40) return null
        const body = (
          <div aria-label={chart.title ?? t('sheets.chart.label')} className="pointer-events-auto absolute rounded-md border border-border bg-background shadow-sm"
            style={{ left: (from.x - HEADER_W) * zoom, top: (from.y - HEADER_H) * zoom, width, height }}>
            <Plot chart={chart} data={chartData(store, chart)} width={width} height={height} />
          </div>
        )
        return <ContextMenu key={chart.id} entries={entries(chart)} disabled={!state.writable}>{body}</ContextMenu>
      })}
    </div>
  )
}
