import { useT, type MessageKey } from '@/i18n'
import { RovingContext, ToolItemView, type ToolItem } from '../sharedShell'
import { fillCell, selectedTable, tableCommand, canRestructure } from '../engine/tableActions'
import type { SlidesStore } from '../engine/SlidesStore'
import type { Rect } from '../model'

type Props = { store: SlidesStore; rect: Rect; unit: number }

export function TableBar({ store, rect, unit }: Props) {
  const t = useT()
  const table = selectedTable(store)
  if (!table) return null
  const free = canRestructure(store)
  const item = (id: string, icon: Extract<ToolItem, { kind: 'button' }>['icon'], label: MessageKey, command: Parameters<typeof tableCommand>[1], disabled = !free): ToolItem => ({ kind: 'button', id, icon, label: t(label), disabled, editing: true, onPress: () => tableCommand(store, command) })
  const items: ToolItem[] = [
    item('rowAbove', 'add_row_above', 'slides.table.rowAbove', 'rowAbove'),
    item('rowBelow', 'add_row_below', 'slides.table.rowBelow', 'rowBelow'),
    item('colLeft', 'add_column_left', 'slides.table.colLeft', 'colLeft'),
    item('colRight', 'add_column_right', 'slides.table.colRight', 'colRight'),
    { kind: 'divider', id: 'd1' },
    item('rowDelete', 'table_rows', 'slides.table.rowDelete', 'rowDelete', !free || table.rows.length <= 1),
    item('colDelete', 'view_column', 'slides.table.colDelete', 'colDelete', !free || table.columns.length <= 1),
    { kind: 'divider', id: 'd2' },
    { kind: 'color', id: 'cellFill', icon: 'format_color_fill', label: t('slides.table.cellFill'), value: null, resetLabel: t('office.color.none'), editing: true, onPick: (color) => fillCell(store, color) },
    { kind: 'divider', id: 'd3' },
    item('tableDelete', 'delete_forever', 'slides.table.delete', 'tableDelete', false),
  ]
  const top = rect.y * unit
  return (
    <RovingContext value={{ active: null, first: 'rowAbove' }}>
      <div role="toolbar" aria-label={t('slides.table.bar')} className="absolute z-3 flex items-center gap-0.5 rounded-lg border border-border bg-popover p-1 shadow-md" style={{ left: Math.max(0, rect.x * unit), top: top >= 48 ? top - 44 : (rect.y + rect.cy) * unit + 8 }}>
        {items.map((entry) => <ToolItemView key={entry.id} item={entry} />)}
      </div>
    </RovingContext>
  )
}
