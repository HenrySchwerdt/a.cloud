import { router } from '@inertiajs/react'
import Box from '@mui/material/Box'
import { StatusChip } from '@/ui/kit'
import List from '@mui/material/List'
import ListItem from '@mui/material/ListItem'
import ListItemIcon from '@mui/material/ListItemIcon'
import ListItemText from '@mui/material/ListItemText'
import Typography from '@mui/material/Typography'
import type { ConnectedAppView, SessionView } from '@/types/api'
import { useFormat, useT } from '@/i18n'
import { Button } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import { AccountPage, Card } from '@/features/account'
import { deviceLabel, isMobileDevice } from '@/i18n/device'
import { MonitorIcon, MonitorSmartphoneIcon, SmartphoneIcon } from 'lucide-react'

export function SessionsView({ sessions, apps }: { sessions: SessionView[]; apps: ConnectedAppView[] }) {
  const t = useT()
  const format = useFormat()
  const others = sessions.filter((session) => !session.isCurrent).length
  return (
    <AccountPage title={t('sessions.title')} lead={t('sessions.lead')}>
      <Card title={t('sessions.browsers')}>
        <List disablePadding>
          {sessions.map((session) => (
            <ListItem
              key={session.id}
              disableGutters
              secondaryAction={
                session.isCurrent ? (
                  <StatusChip label={t('sessions.current')} tone="primary" />
                ) : (
                  <Button variant="text" onClick={() => router.delete(`/account/sessions/${session.id}`, { preserveScroll: true })}>
                    {t('sessions.end')}
                  </Button>
                )
              }
            >
              <ListItemIcon>
                <Icon icon={isMobileDevice(session.device) ? SmartphoneIcon : MonitorIcon} size={24} />
              </ListItemIcon>
              <ListItemText
                primary={deviceLabel(t, session.device) ?? t('sessions.unknownDevice')}
                secondary={`${session.ip} · ${t('sessions.lastUse', { date: format.dateTime(session.lastSeenAt) })}`}
              />
            </ListItem>
          ))}
        </List>
        <Box sx={{ mt: 2 }}>
          <Button variant="danger" disabled={others === 0} onClick={() => router.delete('/account/sessions', { preserveScroll: true })}>
            {t('sessions.endOthers')}
          </Button>
        </Box>
      </Card>
      <Card title={t('sessions.apps')}>
        {apps.length === 0 ? (
          <Typography variant="body2" color="text.secondary">
            {t('sessions.noApps')}
          </Typography>
        ) : (
          <List disablePadding>
            {apps.map((app) => (
              <ListItem
                key={app.id}
                disableGutters
                secondaryAction={
                  <Button variant="text" onClick={() => router.delete(`/account/apps/${app.id}`, { preserveScroll: true })}>
                    {t('sessions.end')}
                  </Button>
                }
              >
                <ListItemIcon>
                  <Icon icon={MonitorSmartphoneIcon} size={24} />
                </ListItemIcon>
                <ListItemText
                  primary={app.name}
                  secondary={app.lastUsedAt ? t('sessions.appUsed', { date: format.dateTime(app.lastUsedAt), ip: app.lastIp ?? '' }) : t('sessions.appNever')}
                />
              </ListItem>
            ))}
          </List>
        )}
        <Box sx={{ mt: 2 }}>
          <Button variant="danger" disabled={apps.length === 0} onClick={() => router.delete('/account/apps', { preserveScroll: true })}>
            {t('sessions.endAllApps')}
          </Button>
        </Box>
      </Card>
    </AccountPage>
  )
}
