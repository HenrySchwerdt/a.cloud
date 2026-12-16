import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import type { IssueRowView, ProjectWorkView } from '@/types/api'
import { EmptyState } from '@/ui/EmptyState'
import { Button } from '@/ui/Button'
import { StatusChip } from '@/ui/kit'
import { useProjectsT } from '../messages'
import { goTo, issueUrl } from '../model/nav'
import { openCreate } from '../state/create'
import { IssueKey, PriorityIcon } from './Glyphs'
import { ClockIcon, PlusIcon } from 'lucide-react'

function List({ title, issues, empty }: { title: string; issues: IssueRowView[]; empty: string }) {
  return (
    <Box component="section" sx={{ border: 1, borderColor: 'divider', borderRadius: 2, bgcolor: 'background.paper', overflow: 'hidden' }}>
      <Typography component="h2" sx={{ fontSize: 15, fontWeight: 500, px: 2, py: 1.5, bgcolor: 'action.hover' }}>{title}</Typography>
      {issues.length === 0 ? <Typography sx={{ p: 2, fontSize: 14, color: 'text.secondary' }}>{empty}</Typography> : null}
      {issues.map((issue) => (
        <Box key={issue.id} component="a" href={issueUrl(issue.projectKey, issue.key)} onClick={(event: React.MouseEvent) => { event.preventDefault(); goTo(issueUrl(issue.projectKey, issue.key)) }} sx={{ display: 'flex', alignItems: 'center', gap: 1.5, px: 2, minHeight: 44, borderTop: 1, borderColor: 'divider', color: 'inherit', textDecoration: 'none', '&:hover': { bgcolor: 'action.hover' } }}>
          <PriorityIcon value={issue.priority} />
          <Box sx={{ width: 84, flex: 'none' }}><IssueKey value={issue.key} resolved={issue.resolved} /></Box>
          <Typography noWrap sx={{ flex: 1, fontSize: 14 }}>{issue.summary}</Typography>
          {issue.dueDate ? <StatusChip label={issue.dueDate} outlined /> : null}
        </Box>
      ))}
    </Box>
  )
}

export function WorkView({ work }: { work: ProjectWorkView }) {
  const t = useProjectsT()
  return (
    <Box sx={{ p: 3, display: 'grid', gap: 2.5, maxWidth: 960 }}>
      <Box sx={{ display: 'flex', alignItems: 'center' }}>
        <Typography component="h1" variant="h5" sx={{ flex: 1, fontWeight: 400 }}>{t('prj.nav.work')}</Typography>
        <Button variant="filled" icon={PlusIcon} onClick={() => openCreate()}>{t('prj.issue.create')}</Button>
      </Box>
      {work.assigned.length === 0 && work.recent.length === 0 ? <EmptyState icon={ClockIcon} title={t('prj.work.empty')} body={t('prj.work.emptyBody')} /> : null}
      {work.assigned.length > 0 || work.recent.length > 0 ? <List title={t('prj.work.assigned')} issues={work.assigned} empty={t('prj.work.noneAssigned')} /> : null}
      {work.recent.length > 0 ? <List title={t('prj.work.recent')} issues={work.recent} empty="" /> : null}
    </Box>
  )
}
