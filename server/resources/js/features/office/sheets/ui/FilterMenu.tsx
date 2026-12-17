import { useState } from 'react'
import { Button } from '@/ui/Button'
import { Checkbox, TextField } from '@/ui/Fields'
import { Select, Surface } from '@/ui/kit'
import { useT } from '@/i18n'
import { columnLabel } from '../engine/addr'
import { CONDITION_OPS, columnFilterOf, distinctValues, filterRange, setColumnFilter, setFilter } from '../engine/filter'
import { sortRange } from '../engine/sort'
import type { SheetStore } from '../engine/SheetStore'
import { useSheet } from './useSheet'
import { ArrowDownAZIcon, ArrowUpZAIcon } from 'lucide-react'

type Draft = { op: string; value: string; checked: ReadonlySet<string> | null; search: string }
const NONE = 'none'

export function FilterMenu({ store }: { store: SheetStore }) {
  const menu = useSheet(store, (state) => state.filterMenu)
  const filter = useSheet(store, (state) => state.data.get(state.activeId)?.autoFilter ?? null)
  if (!menu || !filter) return null
  return <FilterBody key={`${menu.col}:${menu.x}:${menu.y}`} store={store} col={menu.col} position={{ x: menu.x, y: menu.y }} />
}

function FilterBody({ store, col, position }: { store: SheetStore; col: number; position: { x: number; y: number } }) {
  const t = useT()
  const [draft, setDraft] = useState<Draft | null>(null)
  const filter = store.sheet().autoFilter
  const range = filter ? filterRange(filter) : null
  const saved = columnFilterOf(filter, col)
  const close = () => { store.set({ filterMenu: null }); store.focusGrid() }
  if (!filter || !range) return null
  const all = distinctValues(store, filter, col)
  const current: Draft = draft ?? {
    op: saved?.conditions?.[0]?.op ?? NONE, value: saved?.conditions?.[0]?.value ?? '',
    checked: saved?.values ? new Set(saved.values) : null, search: '',
  }
  const update = (next: Partial<Draft>) => setDraft({ ...current, ...next })
  const shown = all.filter((value) => value.toLowerCase().includes(current.search.toLowerCase()))
  const isChecked = (value: string) => current.checked === null || current.checked.has(value)
  const toggle = (value: string) => {
    const next = new Set(current.checked ?? all)
    if (next.has(value)) next.delete(value)
    else next.add(value)
    update({ checked: next })
  }
  const apply = () => {
    if (current.op !== NONE && current.value !== '') setColumnFilter(store, col, { col, conditions: [{ op: current.op, value: current.value }], all: false })
    else if (current.checked !== null && current.checked.size < all.length) setColumnFilter(store, col, { col, values: [...current.checked], all: false })
    else setColumnFilter(store, col, null)
    close()
  }
  const sort = (ascending: boolean) => {
    sortRange(store, range, range.left + col, ascending)
    setFilter(store, store.sheet().autoFilter)
    close()
  }
  const ops = [{ value: NONE, label: t('sheets.filter.none') }, ...CONDITION_OPS.map((op) => ({ value: op, label: t(`sheets.filter.op.${op}`) }))]
  return (
    <Surface open position={position} onClose={close} width={280} label={t('sheets.filter.menu', { col: columnLabel(range.left + col) })} restoreFocus={false}>
      <div className="flex flex-col gap-3">
        <div className="flex gap-1">
          <Button variant="text" compact icon={ArrowDownAZIcon} onClick={() => sort(true)}>{t('office.cmd.sortAsc')}</Button>
          <Button variant="text" compact icon={ArrowUpZAIcon} onClick={() => sort(false)}>{t('office.cmd.sortDesc')}</Button>
        </div>
        <Select label={t('sheets.filter.byCondition')} value={current.op} options={ops} onChange={(op) => update({ op })} field />
        {current.op !== NONE && <TextField label={t('sheets.filter.value')} value={current.value} onChange={(event) => update({ value: event.target.value })} onKeyDown={(event) => { if (event.key === 'Enter') apply() }} />}
        <TextField label={t('sheets.filter.search')} value={current.search} onChange={(event) => update({ search: event.target.value })} />
        <div className="flex gap-1">
          <Button variant="text" compact onClick={() => update({ checked: null })}>{t('sheets.filter.selectAll')}</Button>
          <Button variant="text" compact onClick={() => update({ checked: new Set() })}>{t('sheets.filter.clear')}</Button>
        </div>
        <div role="group" aria-label={t('sheets.filter.byValues')} className="flex max-h-48 flex-col overflow-y-auto">
          {shown.map((value) => <Checkbox key={value} label={value === '' ? t('sheets.filter.blank') : value} checked={isChecked(value)} onChange={() => toggle(value)} />)}
        </div>
        <div className="flex justify-end gap-2">
          <Button onClick={close}>{t('office.common.cancel')}</Button>
          <Button variant="filled" onClick={apply}>{t('sheets.filter.apply')}</Button>
        </div>
      </div>
    </Surface>
  )
}
