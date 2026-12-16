import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import type { IssueNoticeView } from '@/types/api'
import { Button } from '@/ui/Button'
import { EmptyState } from '@/ui/EmptyState'
import { projectsApi } from '../data/projectsApi'
import { useProjectsT } from '../messages'
import { act } from '../model/act'
import { useFormatter } from '../model/format'
import { goTo, issueUrl } from '../model/nav'
import { ClockIcon } from 'lucide-react'

export function NoticesView({ notices }: { notices: IssueNoticeView[] }) {
  const t = useProjectsT()
  const format = useFormatter()
  const open = (notice: IssueNoticeView) => {
    void projectsApi.readNotices(notice.id).then(() => goTo(issueUrl(notice.issueKey.replace(/-\d+$/, ''), notice.issueKey)))
  }
  return (
    <Box sx={{ p: 3, display: 'grid', gap: 2, maxWidth: 860 }}>
      <Box sx={{ display: 'flex', alignItems: 'center' }}>
        <Typography component="h1" variant="h5" sx={{ flex: 1, fontWeight: 400 }}>{t('prj.nav.notifications')}</Typography>
        <Button variant="text" disabled={notices.every((notice) => notice.read)} onClick={() => void act(() => projectsApi.readNotices(), 'notices')}>{t('prj.notices.readAll')}</Button>
      </Box>
      {notices.length === 0 ? <EmptyState icon={ClockIcon} title={t('prj.notices.empty')} body={t('prj.notices.emptyBody')} /> : null}
      <Box sx={{ border: notices.length ? 1 : 0, borderColor: 'divider', borderRadius: 2, overflow: 'hidden', bgcolor: 'background.paper' }}>
        {notices.map((notice) => (
          <Box key={notice.id} component="button" onClick={() => open(notice)} sx={{ all: 'unset', boxSizing: 'border-box', width: '100%', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 1.5, px: 2, minHeight: 56, borderTop: 1, borderColor: 'divider', '&:first-of-type': { borderTop: 0 }, bgcolor: notice.read ? 'transparent' : 'primaryContainer.main', '&:hover': { bgcolor: 'action.hover' } }}>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography noWrap sx={{ fontSize: 14, fontWeight: notice.read ? 400 : 500 }}>{t.by(`prj.notice.${notice.kind}`, { actor: notice.actorName ?? t('prj.deletedUser'), key: notice.issueKey })}</Typography>
              <Typography noWrap sx={{ fontSize: 13, color: 'text.secondary' }}>{notice.issueKey} · {notice.issueSummary}</Typography>
            </Box>
            <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>{format.modified(notice.createdAt)}</Typography>
          </Box>
        ))}
      </Box>
    </Box>
  )
}
