import { useSyncExternalStore } from 'react'
import { mergeCells, splitCell } from 'prosemirror-tables'
import { useT } from '@/i18n'
import { RovingContext, ToolItemView, type ToolItem } from '../sharedShell'
import type { DocsEngine } from '../engine/DocsEngine'
import type { TableLayout } from './layout'
import { TableStylePicker } from './TableStylePicker'
import { selectedCells, setCellBackground, setCellVAlign, tableAt, toggleHeaderRow } from './tableOps'
import { deleteTable } from 'prosemirror-tables'

type Props = { engine: DocsEngine; layout: TableLayout }

export function TableBar({ engine, layout }: Props) {
  const t = useT()
  const state = useSyncExternalStore(engine.subscribe, engine.getState, engine.getState)
  console.log('TB', state.selection.constructor.name, engine.can(mergeCells))
  const found = tableAt(state)
  const cell = selectedCells(state)[0]
  const background = typeof cell?.node.attrs.background === 'string' ? cell.node.attrs.background : null
  const header = found?.node.firstChild?.attrs.header === true
  const vAlign = cell?.node.attrs.vAlign
  const items: ToolItem[] = [
    { kind: 'color', id: 'cellColor', icon: 'format_color_fill', label: t('office.table.cellColor'), value: background, resetLabel: t('office.color.none'), onPick: (color) => void engine.exec(setCellBackground(color)) },
    {
      kind: 'dropdown',
      id: 'valign',
      icon: vAlign === 'center' ? 'vertical_align_center' : vAlign === 'bottom' ? 'vertical_align_bottom' : 'vertical_align_top',
      label: t('office.table.valign'),
      options: [
        { id: 'top', label: t('office.table.alignTop'), icon: 'vertical_align_top', selected: vAlign === 'top' || !vAlign ? true : undefined, onSelect: () => void engine.exec(setCellVAlign('top')) },
        { id: 'center', label: t('office.table.alignMiddle'), icon: 'vertical_align_center', selected: vAlign === 'center' ? true : undefined, onSelect: () => void engine.exec(setCellVAlign('center')) },
        { id: 'bottom', label: t('office.table.alignBottom'), icon: 'vertical_align_bottom', selected: vAlign === 'bottom' ? true : undefined, onSelect: () => void engine.exec(setCellVAlign('bottom')) },
      ],
    },
    { kind: 'divider', id: 'd1' },
    { kind: 'button', id: 'merge', icon: 'cell_merge', label: t('office.cmd.merge'), disabled: !engine.can(mergeCells), onPress: () => void engine.exec(mergeCells) },
    { kind: 'button', id: 'split', icon: 'call_split', label: t('office.cmd.unmerge'), disabled: !engine.can(splitCell), onPress: () => void engine.exec(splitCell) },
    { kind: 'button', id: 'header', icon: 'header_row', label: t('office.table.headerRow'), active: header, onPress: () => void engine.exec(toggleHeaderRow()) },
    { kind: 'custom', id: 'styles', width: 44, render: () => <TableStylePicker engine={engine} /> },
    { kind: 'divider', id: 'd2' },
    { kind: 'button', id: 'delete', icon: 'delete_forever', label: t('office.table.delete'), onPress: () => void engine.exec(deleteTable) },
  ]
  return (
    <RovingContext value={{ active: null, first: 'cellColor' }}>
      <div role="toolbar" aria-label={t('office.cmd.tableMenu')} className="absolute z-3 flex items-center gap-0.5 rounded-lg border border-border bg-popover p-1 shadow-md" style={{ left: layout.left, top: layout.top >= 62 ? layout.top - 62 : layout.top + layout.height + 8 }}>
        {items.map((item) => (
          <ToolItemView key={item.id} item={item} />
        ))}
      </div>
    </RovingContext>
  )
}
