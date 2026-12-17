import { useState, useSyncExternalStore, type PointerEvent } from 'react'
import type { Chart } from '@/types/api'
import { ContextMenu, type MenuEntry } from '@/ui/Menu'
import { useT } from '@/i18n'
import { chartData, removeChart, retypeChart } from '../engine/charts'
import { anchorsFor, placeChart, type ChartRect } from '../engine/chartEdit'
import type { SheetStore } from '../engine/SheetStore'
import { cellRect, layoutOf, HEADER_H, HEADER_W } from '../grid/geometry'
import { Plot } from './ChartPlot'
import { ChartBarIcon, ChartLineIcon, PencilIcon, Trash2Icon } from 'lucide-react'

type Corner = 'move' | 'nw' | 'ne' | 'sw' | 'se'
type Drag = { id: string; corner: Corner; startX: number; startY: number; dx: number; dy: number }
const CORNERS: readonly Exclude<Corner, 'move'>[] = ['nw', 'ne', 'sw', 'se']
const CURSORS: Record<Corner, string> = { move: 'move', nw: 'nwse-resize', se: 'nwse-resize', ne: 'nesw-resize', sw: 'nesw-resize' }
const MIN_PX = 80

function movedRect(rect: ChartRect, drag: Drag, zoom: number): ChartRect {
  const dx = drag.dx / zoom
  const dy = drag.dy / zoom
  if (drag.corner === 'move') return { left: rect.left + dx, right: rect.right + dx, top: rect.top + dy, bottom: rect.bottom + dy }
  const west = drag.corner.includes('w')
  const north = drag.corner.startsWith('n')
  return {
    left: west ? Math.min(rect.left + dx, rect.right - MIN_PX) : rect.left,
    right: west ? rect.right : Math.max(rect.right + dx, rect.left + MIN_PX),
    top: north ? Math.min(rect.top + dy, rect.bottom - MIN_PX) : rect.top,
    bottom: north ? rect.bottom : Math.max(rect.bottom + dy, rect.top + MIN_PX),
  }
}

export function ChartLayer({ store }: { store: SheetStore }) {
  const t = useT()
  const state = useSyncExternalStore(store.subscribePaint, () => store.state)
  const [drag, setDrag] = useState<Drag | null>(null)
  const data = state.data.get(state.activeId)
  if (!data || !data.charts.length) return null
  const layout = layoutOf(state, data)
  const zoom = state.zoom
  const edit = (chart: Chart) => store.set({ panel: 'chart', chartMenu: chart.id })
  const entries = (chart: Chart): MenuEntry[] => [
    { id: 'edit', label: t('sheets.chart.edit'), icon: PencilIcon, onSelect: () => edit(chart) },
    { kind: 'separator', id: 'sep1' },
    { id: 'bar', label: t('sheets.chart.bar'), icon: ChartBarIcon, checked: chart.kind === 'bar', onSelect: () => retypeChart(store, chart.id, 'bar') },
    { id: 'line', label: t('sheets.chart.line'), icon: ChartLineIcon, checked: chart.kind === 'line', onSelect: () => retypeChart(store, chart.id, 'line') },
    { kind: 'separator', id: 'sep' },
    { id: 'delete', label: t('sheets.chart.delete'), icon: Trash2Icon, danger: true, onSelect: () => removeChart(store, chart.id) },
  ]
  const start = (event: PointerEvent<HTMLElement>, chart: Chart, corner: Corner) => {
    if (event.button !== 0) return
    event.stopPropagation()
    event.preventDefault()
    store.set({ selectedChart: chart.id })
    store.focusGrid()
    if (!state.writable) return
    event.currentTarget.setPointerCapture(event.pointerId)
    setDrag({ id: chart.id, corner, startX: event.clientX, startY: event.clientY, dx: 0, dy: 0 })
  }
  const finish = (chart: Chart, rect: ChartRect) => {
    setDrag(null)
    if (drag && (drag.dx !== 0 || drag.dy !== 0)) placeChart(store, chart.id, anchorsFor(data.rows, data.cols, { left: rect.left - HEADER_W, right: rect.right - HEADER_W, top: rect.top - HEADER_H, bottom: rect.bottom - HEADER_H }))
  }
  return (
    <div className="pointer-events-none absolute overflow-hidden" style={{ left: HEADER_W * zoom, top: HEADER_H * zoom, width: Math.max(0, state.viewport.width - HEADER_W * zoom), height: Math.max(0, state.viewport.height - HEADER_H * zoom) }}>
      {data.charts.map((chart) => {
        const from = cellRect(layout, chart.from.row, chart.from.col)
        const to = cellRect(layout, chart.to.row, chart.to.col)
        if (!from || !to) return null
        const base: ChartRect = { left: from.x, top: from.y, right: to.x, bottom: to.y }
        const rect = drag?.id === chart.id ? movedRect(base, drag, zoom) : base
        const width = (rect.right - rect.left) * zoom
        const height = (rect.bottom - rect.top) * zoom
        if (width < 40 || height < 40) return null
        const selected = state.selectedChart === chart.id
        const body = (
          <div role="group" aria-label={chart.title ?? t('sheets.chart.label')} data-selected={selected || undefined}
            className="pointer-events-auto absolute touch-none rounded-md border border-border bg-background shadow-sm data-selected:border-primary data-selected:ring-2 data-selected:ring-ring"
            style={{ left: (rect.left - HEADER_W) * zoom, top: (rect.top - HEADER_H) * zoom, width, height, cursor: state.writable ? CURSORS.move : 'default' }}
            onPointerDown={(event) => start(event, chart, 'move')}
            onPointerMove={(event) => { if (drag?.id === chart.id) setDrag({ ...drag, dx: event.clientX - drag.startX, dy: event.clientY - drag.startY }) }}
            onPointerUp={() => finish(chart, rect)}
            onPointerCancel={() => setDrag(null)}
            onDoubleClick={() => state.writable && edit(chart)}>
            <Plot chart={chart} data={chartData(store, chart)} width={width} height={height} />
            {selected && state.writable && CORNERS.map((corner) => (
              <span key={corner} data-corner={corner} className="absolute size-2 rounded-sm border border-primary bg-background"
                style={{ [corner.startsWith('n') ? 'top' : 'bottom']: -4, [corner.endsWith('w') ? 'left' : 'right']: -4, cursor: CURSORS[corner] }}
                onPointerDown={(event) => start(event, chart, corner)} />
            ))}
          </div>
        )
        return <ContextMenu key={chart.id} entries={entries(chart)} disabled={!state.writable}>{body}</ContextMenu>
      })}
    </div>
  )
}
