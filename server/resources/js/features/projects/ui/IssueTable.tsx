import { Fragment } from 'react'
import Box from '@mui/material/Box'
import Checkbox from '@mui/material/Checkbox'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import TableSortLabel from '@mui/material/TableSortLabel'
import Typography from '@mui/material/Typography'
import type { IssueRowView } from '@/types/api'
import { StatusChip } from '@/ui/kit'
import { useFormatter } from '../model/format'
import { groupName, sortValue, type ColumnId, type GroupId } from '../model/columns'
import { categoryTone, type Lookup } from '../model/meta'
import { useScope } from '../state/context'
import { IssueKey, Person, PriorityIcon, TypeIcon } from './Glyphs'

type Props = {
  issues: IssueRowView[]
  columns: ColumnId[]
  group: GroupId
  sort: { column: ColumnId; desc: boolean }
  onSort: (column: ColumnId) => void
  selected: string | null
  checked: ReadonlySet<number>
  onCheck: (ids: number[], on: boolean) => void
}

function Cell({ issue, column, lookup }: { issue: IssueRowView; column: ColumnId; lookup: Lookup }) {
  const format = useFormatter()
  const status = lookup.status(issue.statusId)
  switch (column) {
    case 'type':
      return <TypeIcon type={lookup.type(issue.typeId)} size={16} />
    case 'key':
      return <IssueKey value={issue.key} resolved={issue.resolved} />
    case 'summary':
      return <Typography noWrap sx={{ fontSize: 14, maxWidth: 520, textDecoration: issue.resolved ? 'line-through' : 'none' }}>{issue.summary}</Typography>
    case 'status':
      return status ? <StatusChip label={status.name} tone={categoryTone(status.category)} /> : null
    case 'priority':
      return <PriorityIcon value={issue.priority} />
    case 'assignee':
      return <Person name={issue.assigneeName} id={issue.assigneeId} size={24} showName />
    case 'due':
      return <>{issue.dueDate ?? ''}</>
    case 'points':
      return <>{issue.points ?? ''}</>
    case 'labels':
      return <>{issue.labels.join(', ')}</>
    case 'updated':
      return <>{format.date(issue.updatedAt)}</>
  }
}

export function IssueTable({ issues, columns, group, sort, onSort, selected, checked, onCheck }: Props) {
  const { t, lookup, open, canEdit } = useScope()
  const sorted = [...issues].sort((a, b) => {
    const [x, y] = [sortValue(a, sort.column, lookup), sortValue(b, sort.column, lookup)]
    return (x < y ? -1 : x > y ? 1 : 0) * (sort.desc ? -1 : 1)
  })
  const none = t('prj.unassigned')
  const names = [...new Set(sorted.map((issue) => groupName(issue, group, lookup, none)))]
  const allOn = issues.length > 0 && issues.every((issue) => checked.has(issue.id))
  return (
    <Table size="small" stickyHeader aria-label={t('prj.tab.issues')}>
      <TableHead>
        <TableRow>
          {canEdit ? <TableCell padding="checkbox"><Checkbox checked={allOn} indeterminate={!allOn && checked.size > 0} onChange={(event) => onCheck(issues.map((issue) => issue.id), event.target.checked)} slotProps={{ input: { 'aria-label': t('prj.list.selectAll') } }} /></TableCell> : null}
          {columns.map((column) => (
            <TableCell key={column} sortDirection={sort.column === column ? (sort.desc ? 'desc' : 'asc') : false}>
              <TableSortLabel active={sort.column === column} direction={sort.desc ? 'desc' : 'asc'} onClick={() => onSort(column)}>{t.by(`prj.col.${column}`)}</TableSortLabel>
            </TableCell>
          ))}
        </TableRow>
      </TableHead>
      <TableBody>
        {names.map((name) => (
          <Fragment key={name}>
            {group !== 'none' ? (
              <TableRow><TableCell colSpan={columns.length + 1} sx={{ bgcolor: 'action.hover', fontWeight: 500 }}><Box component="span">{name}</Box></TableCell></TableRow>
            ) : null}
            {sorted.filter((issue) => groupName(issue, group, lookup, none) === name).map((issue) => (
              <TableRow key={issue.id} hover selected={selected === issue.key} onClick={() => open(issue.key)} sx={{ cursor: 'pointer' }}>
                {canEdit ? <TableCell padding="checkbox" onClick={(event) => event.stopPropagation()}><Checkbox checked={checked.has(issue.id)} onChange={(event) => onCheck([issue.id], event.target.checked)} slotProps={{ input: { 'aria-label': issue.key } }} /></TableCell> : null}
                {columns.map((column) => <TableCell key={column}><Cell issue={issue} column={column} lookup={lookup} /></TableCell>)}
              </TableRow>
            ))}
          </Fragment>
        ))}
      </TableBody>
    </Table>
  )
}
