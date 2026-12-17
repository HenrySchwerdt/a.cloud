import type { Chart } from '@/types/api'
import type { ChartData } from '../engine/charts'

const COLORS = ['var(--signal-indigo)', 'var(--signal-green)', 'var(--signal-amber)', 'var(--signal-gray)']
const BASE = { left: 40, right: 12, top: 32, bottom: 28 }

export function Plot({ chart, data, width, height }: { chart: Chart; data: ChartData; width: number; height: number }) {
  const PAD = { ...BASE, left: BASE.left + (chart.yTitle ? 16 : 0), bottom: BASE.bottom + (chart.xTitle ? 16 : 0) }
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
      {chart.xTitle && <text x={PAD.left + plotW / 2} y={height - 6} textAnchor="middle" className="fill-muted-foreground text-xs">{chart.xTitle}</text>}
      {chart.yTitle && <text x={12} y={PAD.top + plotH / 2} textAnchor="middle" transform={`rotate(-90 12 ${PAD.top + plotH / 2})`} className="fill-muted-foreground text-xs">{chart.yTitle}</text>}
      <line x1={PAD.left} x2={width - PAD.right} y1={y(0)} y2={y(0)} className="stroke-border" />
      <line x1={PAD.left} x2={PAD.left} y1={PAD.top} y2={PAD.top + plotH} className="stroke-border" />
      <text x={PAD.left - 4} y={PAD.top + 4} textAnchor="end" className="fill-muted-foreground text-xs">{Math.round(max * 100) / 100}</text>
      <text x={PAD.left - 4} y={PAD.top + plotH} textAnchor="end" className="fill-muted-foreground text-xs">{Math.round(min * 100) / 100}</text>
      {data.categories.map((name, index) => (index % Math.ceil(count / Math.max(1, plotW / 48)) === 0
        ? <text key={index} x={PAD.left + slot * (index + 0.5)} y={height - 10 - (chart.xTitle ? 16 : 0)} textAnchor="middle" className="fill-muted-foreground text-xs">{name}</text> : null))}
      {data.series.map((series, s) => chart.kind === 'line' ? (
        <polyline key={s} fill="none" strokeWidth={2} stroke={COLORS[s % COLORS.length]}
          points={series.values.flatMap((value, i) => (value === null ? [] : [`${PAD.left + slot * (i + 0.5)},${y(value)}`])).join(' ')} />
      ) : series.values.map((value, i) => value === null ? null : (
        <rect key={`${s}:${i}`} x={PAD.left + slot * i + slot * 0.15 + s * bar} y={Math.min(y(value), y(0))} width={bar} height={Math.abs(y(value) - y(0))} fill={COLORS[s % COLORS.length]} />
      )))}
    </svg>
  )
}
