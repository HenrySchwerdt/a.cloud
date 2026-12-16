import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import TableSortLabel from '@mui/material/TableSortLabel'
import type { FileEntry } from '@/types/api'
import { useT } from '@/i18n'
import { EntryRow, type Columns } from './EntryRow'
import type { EntryBinding } from './binding'
import type { Selection } from './selection'
import type { SortKey, Sorting } from './viewState'
import styles from './browser.module.css'

export const ROW_HEIGHT = 48
export const ROW_HEIGHT_COMPACT = 64
export const HEADER_HEIGHT = 40

export function columnsFor(width: number): Columns {
  const compact = width > 0 && width < 520
  return { compact, owner: width >= 760, modified: !compact, size: width >= 600 && !compact, quick: width >= 900 }
}

type Item = { index: number; start: number; size: number }

type Props = {
  entries: readonly FileEntry[]
  items: readonly Item[]
  total: number
  sorting: Sorting
  selection: Selection
  width: number
  label: string
  bind: (entry: FileEntry) => EntryBinding
  onSort: (key: SortKey) => void
}

function Head({ columns, sorting, onSort }: { columns: Columns; sorting: Sorting; onSort: (key: SortKey) => void }) {
  const t = useT()
  const sortable = (key: SortKey, label: string) => (
    <TableCell role="columnheader" aria-sort={sorting.key === key ? (sorting.dir === 'asc' ? 'ascending' : 'descending') : 'none'} sx={{ p: 0 }}>
      <TableSortLabel active={sorting.key === key} direction={sorting.dir} onClick={() => onSort(key)} sx={{ display: 'flex', width: '100%', height: HEADER_HEIGHT, px: 2, justifyContent: 'flex-start', whiteSpace: 'nowrap' }}>
        {label}
      </TableSortLabel>
    </TableCell>
  )
  return (
    <TableHead>
      <TableRow role="row" aria-rowindex={1}>
        {sortable('name', t('files.col.name'))}
        {columns.owner ? <TableCell role="columnheader">{t('files.col.owner')}</TableCell> : null}
        {columns.modified ? sortable('modified', t('files.col.modified')) : null}
        {columns.size ? sortable('size', t('files.col.size')) : null}
        <TableCell role="columnheader" sx={{ p: 0 }} />
      </TableRow>
    </TableHead>
  )
}

export function EntryTable({ entries, items, total, sorting, selection, width, label, bind, onSort }: Props) {
  const columns = columnsFor(width)
  const span = 2 + (columns.owner ? 1 : 0) + (columns.modified ? 1 : 0) + (columns.size ? 1 : 0)
  const first = items[0]
  const last = items[items.length - 1]
  const before = first ? Math.max(0, first.start - (columns.compact ? 0 : HEADER_HEIGHT)) : 0
  const after = last ? Math.max(0, total - (last.start + last.size)) : 0
  const spacer = (height: number, key: string) =>
    height > 0 ? (
      <TableRow key={key} role="presentation" aria-hidden="true">
        <TableCell role="presentation" colSpan={span} style={{ height, padding: 0, border: 0 }} />
      </TableRow>
    ) : null
  return (
    <Table
      role="grid"
      stickyHeader
      aria-label={label}
      aria-multiselectable="true"
      aria-rowcount={entries.length + 1}
      aria-activedescendant={selection.focus === null ? undefined : `entry-${selection.focus}`}
      tabIndex={0}
      className={styles.grid}
      sx={{
        tableLayout: 'fixed',
        '& .MuiTableCell-root': { px: 2, height: columns.compact ? ROW_HEIGHT_COMPACT : ROW_HEIGHT, py: 0, borderColor: 'divider', overflow: 'hidden' },
        '& .MuiTableCell-head': { height: HEADER_HEIGHT, fontWeight: 450, color: 'text.secondary', backgroundColor: 'background.paper' },
        '& .MuiTableCell-head .MuiTableSortLabel-root': { color: 'text.secondary' },
        '& col.name': { width: 'auto' },
      }}
    >
      <colgroup>
        <col className="name" />
        {columns.owner ? <col style={{ width: 220 }} /> : null}
        {columns.modified ? <col style={{ width: 210 }} /> : null}
        {columns.size ? <col style={{ width: 130 }} /> : null}
        <col style={{ width: columns.quick ? 208 : 56 }} />
      </colgroup>
      {columns.compact ? null : <Head columns={columns} sorting={sorting} onSort={onSort} />}
      <TableBody>
        {spacer(before, 'before')}
        {items.map((item) => {
          const entry = entries[item.index]
          if (!entry) return null
          return <EntryRow key={entry.id} entry={entry} index={item.index} selected={selection.ids.has(entry.id)} active={selection.focus === entry.id} binding={bind(entry)} columns={columns} />
        })}
        {spacer(after, 'after')}
      </TableBody>
    </Table>
  )
}
