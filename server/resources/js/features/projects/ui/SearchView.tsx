import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import type { IssueFilterView, IssuePage } from '@/types/api'
import { EmptyState } from '@/ui/EmptyState'
import { useProjectsT } from '../messages'
import { useFormatter } from '../model/format'
import { goTo, issueUrl } from '../model/nav'
import { IssueKey, Person, PriorityIcon } from './Glyphs'
import { QueryBar } from './QueryBar'
import { SearchIcon } from 'lucide-react'

type Props = { url: string; result: IssuePage; query: string; error: string | null; filters: IssueFilterView[] }

export function SearchView({ url, result, query, error, filters }: Props) {
  const t = useProjectsT()
  const format = useFormatter()
  return (
    <Box sx={{ p: 3, display: 'grid', gap: 2 }}>
      <QueryBar url={url} query={query} error={error} total={result.total} filters={filters} />
      {query === '' ? <Typography sx={{ fontSize: 14, color: 'text.secondary', maxWidth: 640 }}>{t('prj.query.help')}</Typography> : null}
      {query !== '' && result.issues.length === 0 && !error ? <EmptyState icon={SearchIcon} title={t('prj.list.empty')} body={t('prj.list.emptyBody')} /> : null}
      <Box sx={{ border: result.issues.length ? 1 : 0, borderColor: 'divider', borderRadius: 2, overflow: 'hidden', bgcolor: 'background.paper' }}>
        {result.issues.map((issue) => (
          <Box key={issue.id} component="button" onClick={() => goTo(issueUrl(issue.projectKey, issue.key))} sx={{ all: 'unset', boxSizing: 'border-box', width: '100%', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 1.5, px: 2, minHeight: 48, borderTop: 1, borderColor: 'divider', '&:first-of-type': { borderTop: 0 }, '&:hover': { bgcolor: 'action.hover' } }}>
            <PriorityIcon value={issue.priority} />
            <Box sx={{ width: 92, flex: 'none' }}><IssueKey value={issue.key} resolved={issue.resolved} /></Box>
            <Typography noWrap sx={{ flex: 1, fontSize: 14, textDecoration: issue.resolved ? 'line-through' : 'none' }}>{issue.summary}</Typography>
            <Person name={issue.assigneeName} id={issue.assigneeId} size={24} />
            <Typography sx={{ fontSize: 12, color: 'text.secondary', width: 90, textAlign: 'right' }}>{format.date(issue.updatedAt)}</Typography>
          </Box>
        ))}
      </Box>
    </Box>
  )
}
