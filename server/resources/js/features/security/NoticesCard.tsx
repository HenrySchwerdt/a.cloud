import { router } from '@inertiajs/react'
import Box from '@mui/material/Box'
import List from '@mui/material/List'
import ListItem from '@mui/material/ListItem'
import ListItemIcon from '@mui/material/ListItemIcon'
import ListItemText from '@mui/material/ListItemText'
import type { NoticeView } from '@/types/api'
import { useFormat, useT } from '@/i18n'
import { Button } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import { Card } from '@/features/account'
import { deviceLabel } from '@/i18n/device'
import { CircleAlertIcon, InfoIcon } from 'lucide-react'

export function NoticesCard({ notices }: { notices: NoticeView[] }) {
  const t = useT()
  const format = useFormat()
  if (notices.length === 0) return null
  const unread = notices.some((notice) => !notice.isRead)
  return (
    <Card title={t('notices.title')}>
      <List disablePadding>
        {notices.map((notice) => {
          const text = notice.kind === 'new_device' ? t('notices.newDevice', { device: deviceLabel(t, notice.details.userAgent ?? '') ?? t('sessions.unknownDevice'), ip: notice.details.address ?? '' }) : notice.message
          return (
          <ListItem key={notice.id} disableGutters alignItems="flex-start">
            <ListItemIcon sx={{ mt: 0.5 }}>
              <Box component="span" sx={{ display: 'inline-flex', flex: 'none', color: notice.isRead ? 'text.secondary' : 'primary.main' }}><Icon icon={notice.isRead ? InfoIcon : CircleAlertIcon} size={24} /></Box>
            </ListItemIcon>
            <ListItemText primary={text} secondary={format.dateTime(notice.createdAt)} slotProps={{ primary: { sx: { fontWeight: notice.isRead ? 400 : 500, wordBreak: 'break-word' } } }} />
          </ListItem>
          )
        })}
      </List>
      {unread ? (
        <Box sx={{ mt: 1 }}>
          <Button variant="text" onClick={() => router.post('/account/notices/read', {}, { preserveScroll: true })}>
            {t('notices.read')}
          </Button>
        </Box>
      ) : null}
    </Card>
  )
}
