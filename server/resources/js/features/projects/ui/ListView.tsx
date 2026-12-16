import { useState } from 'react'
import { router } from '@inertiajs/react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import type { IssueFilterView, IssuePage } from '@/types/api'
import { Button } from '@/ui/Button'
import { Menu, type MenuEntry } from '@/ui/Menu'
import { Select } from '@/ui/kit'
import { useStoredValue, writeStored } from '@/ui/hooks/useStoredValue'
import { EmptyState } from '@/ui/EmptyState'
import { useProjectsT } from '../messages'
import { COLUMNS, GROUPS, parseColumns, type ColumnId, type GroupId } from '../model/columns'
import { choose } from '../model/choose'
import { withParam } from '../model/nav'
import { useScope } from '../state/context'
import { BulkBar } from './BulkBar'
import { IssueTable } from './IssueTable'
import { QueryBar } from './QueryBar'
import { useCursor } from './useCursor'
import { SearchIcon } from 'lucide-react'

type ViewState = { group: GroupId; sort: { column: ColumnId; desc: boolean }; checked: ReadonlySet<number> }

const STORE = 'projects.columns'
const PAGE = 50

type Props = { url: string; result: IssuePage; query: string; error: string | null; filters: IssueFilterView[]; selected: string | null; offset: number }

export function ListView({ url, result, query, error, filters, selected, offset }: Props) {
  const t = useProjectsT()
  const { canEdit, config } = useScope()
  const columns = parseColumns(useStoredValue(STORE, ''))
  const [view, setView] = useState<ViewState>({ group: 'none', sort: { column: 'key', desc: true }, checked: new Set() })
  const { group, sort, checked } = view
  useCursor(result.issues.map((issue) => issue.key), selected)
  const toggle = (id: ColumnId) => {
    const next = columns.includes(id) ? columns.filter((column) => column !== id) : COLUMNS.filter((column) => column === id || columns.includes(column))
    writeStored(STORE, (next.length > 0 ? next : columns).join(','))
  }
  const entries: MenuEntry[] = COLUMNS.map((id) => ({ id, label: t.by(`prj.col.${id}`), checked: columns.includes(id), onSelect: () => toggle(id) }))
  const check = (ids: number[], on: boolean) => setView((current) => ({ ...current, checked: new Set(on ? [...current.checked, ...ids] : [...current.checked].filter((id) => !ids.includes(id))) }))
  const page = (next: number) => router.visit(withParam(url, 'offset', next > 0 ? String(next) : null), { preserveState: true, preserveScroll: false })
  return (
    <Box sx={{ p: 3, display: 'grid', gap: 2 }}>
      <QueryBar url={url} query={query} error={error} total={result.total} filters={filters} />
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
        {checked.size > 0 && canEdit ? <BulkBar ids={[...checked]} statuses={config.statuses} onDone={() => setView({ ...view, checked: new Set() })} /> : null}
        <Box sx={{ flex: 1 }} />
        <Select label={t('prj.board.group')} value={group} pill width={170} options={GROUPS.map((id) => ({ value: id, label: t.by(`prj.group.${id}`) }))} onChange={(value) => setView({ ...view, group: choose(GROUPS, value) ?? 'none' })} />
        <Menu trigger={<Button variant="tonal">{t('prj.list.columns')}</Button>} entries={entries} align="end" />
      </Box>
      {result.issues.length === 0 ? (
        <EmptyState icon={SearchIcon} title={t('prj.list.empty')} body={t('prj.list.emptyBody')} />
      ) : (
        <IssueTable issues={result.issues} columns={columns} group={group} sort={sort} onSort={(column) => setView((current) => ({ ...current, sort: { column, desc: current.sort.column === column ? !current.sort.desc : false } }))} selected={selected} checked={checked} onCheck={check} />
      )}
      {result.total > PAGE ? (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, justifyContent: 'center' }}>
          <Button variant="text" disabled={offset === 0} onClick={() => page(Math.max(0, offset - PAGE))}>{t('prj.list.previous')}</Button>
          <Typography sx={{ fontSize: 13 }}>{`${offset + 1}–${Math.min(offset + PAGE, result.total)} / ${result.total}`}</Typography>
          <Button variant="text" disabled={offset + PAGE >= result.total} onClick={() => page(offset + PAGE)}>{t('prj.list.next')}</Button>
        </Box>
      ) : null}
    </Box>
  )
}
