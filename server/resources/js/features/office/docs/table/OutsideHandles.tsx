import Box from '@mui/material/Box'
import { ToolbarButton } from '@/ui/kit'
import { useT } from '@/i18n'
import { OfficeIcon } from '../sharedShell'
import type { DocsEngine } from '../engine/DocsEngine'
import { DragStrip } from './DragStrip'
import type { TableLayout } from './layout'
import { insertColumnAt, insertRowAt, moveColumn, moveRow, selectColumn, selectRow } from './tableOps'

const GRIP = 8
const OFFSET = 14

type Span = { start: number; size: number }

function nearest(spans: readonly Span[], center: number): number {
  let best = 0
  spans.forEach((span, index) => {
    const here = Math.abs(span.start + span.size / 2 - center)
    const there = Math.abs((spans[best]?.start ?? 0) + (spans[best]?.size ?? 0) / 2 - center)
    if (here < there) best = index
  })
  return best
}

function Plus({ x, y, label, onPress }: { x: number; y: number; label: string; onPress: () => void }) {
  return (
    <Box sx={{ position: 'absolute', left: x - 12, top: y - 12, width: 24, height: 24, borderRadius: '50%', bgcolor: 'primary.main', color: 'primary.contrastText', opacity: 0, transition: 'opacity 120ms', zIndex: 2, display: 'grid', placeItems: 'center', '&:hover, &:focus-within': { opacity: 1 }, '& button': { color: 'inherit', minWidth: 24, height: 24 } }}>
      <ToolbarButton icon={<OfficeIcon name="add" size={16} />} label={label} onClick={onPress} />
    </Box>
  )
}

type Props = { engine: DocsEngine; layout: TableLayout; zoom: number }

export function OutsideHandles({ engine, layout, zoom }: Props) {
  const t = useT()
  const columns: Span[] = layout.columns.map((column) => ({ start: column.x, size: column.width }))
  const rows: Span[] = layout.rows.map((row) => ({ start: row.y, size: row.height }))
  const gripSx = { bgcolor: 'surfaceContainerHigh', borderRadius: '3px', '&:hover': { bgcolor: 'primaryContainer.main' } }
  return (
    <>
      {columns.map((column, index) => (
        <DragStrip
          key={`gc${index}`}
          axis="x"
          cursor={layout.canReorder ? 'grab' : 'pointer'}
          label={t('office.table.column', { n: index + 1 })}
          sx={{ ...gripSx, left: column.start, top: layout.top - OFFSET, width: column.size, height: GRIP }}
          onClick={() => void engine.exec(selectColumn(index))}
          onEnd={(delta) => {
            if (!layout.canReorder) return
            const target = nearest(columns, column.start + column.size / 2 + delta / zoom)
            if (target !== index) void engine.exec(moveColumn(index, target))
          }}
        >
          {(delta) =>
            delta === null || !layout.canReorder ? null : (
              <Box sx={{ position: 'absolute', top: 0, left: (columns[nearest(columns, column.start + column.size / 2 + delta / zoom)]?.start ?? 0) - column.start, width: 3, height: layout.height + OFFSET, bgcolor: 'primary.main' }} />
            )
          }
        </DragStrip>
      ))}
      {rows.map((row, index) => (
        <DragStrip
          key={`gr${index}`}
          axis="y"
          cursor={layout.canReorder ? 'grab' : 'pointer'}
          label={t('office.table.row', { n: index + 1 })}
          sx={{ ...gripSx, left: layout.left - OFFSET, top: row.start, width: GRIP, height: row.size }}
          onClick={() => void engine.exec(selectRow(index))}
          onEnd={(delta) => {
            if (!layout.canReorder) return
            const target = nearest(rows, row.start + row.size / 2 + delta / zoom)
            if (target !== index) void engine.exec(moveRow(index, target))
          }}
        >
          {(delta) =>
            delta === null || !layout.canReorder ? null : (
              <Box sx={{ position: 'absolute', left: 0, top: (rows[nearest(rows, row.start + row.size / 2 + delta / zoom)]?.start ?? 0) - row.start, height: 3, width: layout.width + OFFSET, bgcolor: 'primary.main' }} />
            )
          }
        </DragStrip>
      ))}
      {Array.from({ length: columns.length + 1 }, (_, boundary) => {
        const x = boundary === 0 ? (columns[0]?.start ?? layout.left) : (columns[boundary - 1]?.start ?? 0) + (columns[boundary - 1]?.size ?? 0)
        return <Plus key={`pc${boundary}`} x={x} y={layout.top - OFFSET - 14} label={t('office.table.insertColumn')} onPress={() => void engine.exec(insertColumnAt(boundary))} />
      })}
      {Array.from({ length: rows.length + 1 }, (_, boundary) => {
        const y = boundary === 0 ? (rows[0]?.start ?? layout.top) : (rows[boundary - 1]?.start ?? 0) + (rows[boundary - 1]?.size ?? 0)
        return <Plus key={`pr${boundary}`} x={layout.left - OFFSET - 14} y={y} label={t('office.table.insertRow')} onPress={() => void engine.exec(insertRowAt(boundary))} />
      })}
    </>
  )
}
