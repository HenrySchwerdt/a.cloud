import type { MenuEntry } from '@/ui/Menu'
import type { Translator } from '@/i18n'
import type { Hit } from '../grid/geometry'
import { clickColumnHeader, clickRowHeader } from '../engine/navigation'
import { cellSelected } from '../engine/selection'
import { clearContents } from '../engine/editOps'
import { deleteAxis, hiddenInSelection, insertAxis, mergeSelection, selectedCount, setFrozen, setHidden, unmergeSelection } from '../engine/structureOps'
import { sortSelection } from '../engine/sort'
import type { SheetStore } from '../engine/SheetStore'
import { ArrowDownAZIcon, ArrowUpZAIcon, EyeIcon, EyeOffIcon, MergeIcon, SnowflakeIcon, Trash2Icon } from 'lucide-react'

export function selectForMenu(store: SheetStore, hit: Hit) {
  const { selection } = store.state
  if (hit.part === 'colHeader' && !selection.ranges.some((range) => range.left <= hit.col && hit.col <= range.right && range.top === 0 && range.bottom >= store.sheet().rowCount - 1)) clickColumnHeader(store, hit.col, { shift: false, additive: false })
  else if (hit.part === 'rowHeader' && !selection.ranges.some((range) => range.top <= hit.row && hit.row <= range.bottom && range.left === 0 && range.right >= store.sheet().colCount - 1)) clickRowHeader(store, hit.row, { shift: false, additive: false })
  else if (hit.part === 'cell' && !cellSelected(selection, hit.row, hit.col)) store.setSelection({ ...selection, ranges: [{ top: hit.row, left: hit.col, bottom: hit.row, right: hit.col }], anchor: { row: hit.row, col: hit.col }, focus: { row: hit.row, col: hit.col }, active: { row: hit.row, col: hit.col } })
}

function axisEntries(store: SheetStore, axis: 'row' | 'col', t: Translator): MenuEntry[] {
  const { first, last } = selectedCount(store, axis)
  const rows = axis === 'row'
  const unhide = hiddenInSelection(store, axis)
  const entries: MenuEntry[] = [
    { id: 'before', label: t(rows ? 'office.cmd.rowAbove' : 'office.cmd.colLeft'), onSelect: () => insertAxis(store, axis, 'before') },
    { id: 'after', label: t(rows ? 'office.cmd.rowBelow' : 'office.cmd.colRight'), onSelect: () => insertAxis(store, axis, 'after') },
    { id: 'delete', label: t(rows ? 'office.cmd.rowDelete' : 'office.cmd.colDelete'), icon: Trash2Icon, danger: true, onSelect: () => deleteAxis(store, axis) },
    { kind: 'separator', id: 'sep1' },
    { id: 'hide', label: t(rows ? 'sheets.menu.hideRows' : 'sheets.menu.hideCols'), icon: EyeOffIcon, onSelect: () => setHidden(store, axis, first, last, true) },
  ]
  if (unhide) entries.push({ id: 'unhide', label: t(rows ? 'sheets.menu.unhideRows' : 'sheets.menu.unhideCols'), icon: EyeIcon, onSelect: () => setHidden(store, axis, Math.max(0, first - 1), last + 1, false) })
  if (!rows) {
    entries.push({ kind: 'separator', id: 'sep2' }, { id: 'sortAsc', label: t('office.cmd.sortAsc'), icon: ArrowDownAZIcon, onSelect: () => sortSelection(store, true) }, { id: 'sortDesc', label: t('office.cmd.sortDesc'), icon: ArrowUpZAIcon, onSelect: () => sortSelection(store, false) })
  }
  entries.push({ kind: 'separator', id: 'sep3' }, {
    id: 'freeze', label: t(rows ? 'sheets.menu.freezeRows' : 'sheets.menu.freezeCols'), icon: SnowflakeIcon,
    onSelect: () => setFrozen(store, rows ? last + 1 : store.sheet().frozen.rows, rows ? store.sheet().frozen.cols : last + 1),
  })
  return entries
}

export function gridEntries(store: SheetStore, hit: Hit | null, t: Translator): MenuEntry[] {
  if (!hit || hit.part === 'corner' || !store.state.writable) return []
  if (hit.part === 'colHeader') return axisEntries(store, 'col', t)
  if (hit.part === 'rowHeader') return axisEntries(store, 'row', t)
  return [
    { id: 'clear', label: t('office.cmd.delete'), onSelect: () => clearContents(store) },
    { kind: 'separator', id: 'sep1' },
    { id: 'rowAbove', label: t('office.cmd.rowAbove'), onSelect: () => insertAxis(store, 'row', 'before') },
    { id: 'colLeft', label: t('office.cmd.colLeft'), onSelect: () => insertAxis(store, 'col', 'before') },
    { id: 'rowDelete', label: t('office.cmd.rowDelete'), icon: Trash2Icon, danger: true, onSelect: () => deleteAxis(store, 'row') },
    { id: 'colDelete', label: t('office.cmd.colDelete'), icon: Trash2Icon, danger: true, onSelect: () => deleteAxis(store, 'col') },
    { kind: 'separator', id: 'sep2' },
    { id: 'merge', label: t('office.cmd.merge'), icon: MergeIcon, onSelect: () => mergeSelection(store, 'all') },
    { id: 'unmerge', label: t('office.cmd.unmerge'), onSelect: () => unmergeSelection(store) },
  ]
}
