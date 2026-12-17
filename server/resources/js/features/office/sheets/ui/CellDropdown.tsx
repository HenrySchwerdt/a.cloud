import { useSyncExternalStore } from 'react'
import { IconButton } from '@/ui/Button'
import { Menu, type MenuEntry } from '@/ui/Menu'
import { useT } from '@/i18n'
import { posKey } from '../engine/addr'
import { parseInput } from '../engine/cellInput'
import { cellText } from '../engine/filter'
import type { SheetStore } from '../engine/SheetStore'
import { listItems, validationAt } from '../engine/validation'
import { cellRect, layoutOf, HEADER_H, HEADER_W } from '../grid/geometry'
import { ChevronDownIcon } from 'lucide-react'

export function CellDropdown({ store }: { store: SheetStore }) {
  const t = useT()
  const state = useSyncExternalStore(store.subscribePaint, () => store.state)
  const data = state.data.get(state.activeId)
  const { row, col } = state.selection.active
  const rule = data && state.writable && !state.edit ? validationAt(data, row, col) : null
  if (!data || !rule || rule.kind !== 'list' || rule.dropdown === false) return null
  const rect = cellRect(layoutOf(state, data), row, col)
  if (!rect || rect.x < HEADER_W || rect.y < HEADER_H) return null
  const current = cellText(store, row, col)
  const pick = (value: string) => {
    store.commit(new Map([[posKey(row, col), parseInput(value, state.locale, store.cellAt(row, col))]]))
    store.focusGrid()
  }
  const entries: MenuEntry[] = listItems(store, rule).map((item) => ({ id: item, label: item, checked: item === current, onSelect: () => pick(item) }))
  const size = 20 * state.zoom
  return (
    <div className="absolute z-3" style={{ left: (rect.x + rect.width) * state.zoom - size - 2, top: (rect.y + rect.height / 2) * state.zoom - size / 2, width: size, height: size }}>
      <Menu align="end" entries={entries} trigger={<IconButton icon={ChevronDownIcon} label={t('sheets.dv.pick')} small />} />
    </div>
  )
}
