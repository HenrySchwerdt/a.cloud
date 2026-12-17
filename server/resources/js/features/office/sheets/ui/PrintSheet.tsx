import { useMediaQuery } from '@/ui/hooks/useMediaQuery'
import { cellText } from '../engine/filter'
import { usedBounds } from '../engine/sheetData'
import type { SheetStore } from '../engine/SheetStore'
import { columnLabel } from '../engine/addr'
import { useSheet } from './useSheet'

export function PrintSheet({ store }: { store: SheetStore }) {
  const printing = useMediaQuery('print')
  const data = useSheet(store, (state) => state.data.get(state.activeId))
  if (!printing || !data) return null
  const { rows, cols } = usedBounds(data)
  const shownRows = Array.from({ length: rows }, (_, row) => row).filter((row) => data.rows.size(row) !== 0)
  const shownCols = Array.from({ length: cols }, (_, col) => col).filter((col) => data.cols.size(col) !== 0)
  return (
    <table className="hidden w-full border-collapse text-sm print:table">
      <thead className="table-header-group">
        <tr>{shownCols.map((col) => <th key={col} className="border border-border px-1 text-xs font-normal text-muted-foreground">{columnLabel(col)}</th>)}</tr>
      </thead>
      <tbody>
        {shownRows.map((row) => (
          <tr key={row} className="break-inside-avoid">
            {shownCols.map((col) => (
              <td key={col} className={typeof store.valueAt(row, col) === 'number' ? 'border border-border px-1 text-right' : 'border border-border px-1'}>{cellText(store, row, col)}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}
