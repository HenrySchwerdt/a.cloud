import { useState } from 'react'
import { router } from '@inertiajs/react'
import type { ConnectedAppView, SessionView } from '@/types/api'
import { AccountPage } from '@/features/account'
import { useFormat, useT } from '@/i18n'
import { deviceLabel, isMobileDevice } from '@/i18n/device'
import { Button } from '@/ui/Button'
import { Card } from '@/ui/Card'
import { ConfirmDialog } from '@/ui/ConfirmDialog'
import { ListRow, RowList } from '@/ui/ListRow'
import { StatusChip } from '@/ui/kit'
import { MonitorIcon, MonitorSmartphoneIcon, SmartphoneIcon } from 'lucide-react'

type Ask = 'others' | 'apps' | null

export function SessionsView({ sessions, apps }: { sessions: SessionView[]; apps: ConnectedAppView[] }) {
  const t = useT()
  const format = useFormat()
  const [ask, setAsk] = useState<Ask>(null)
  const others = sessions.filter((session) => !session.isCurrent).length
  return (
    <AccountPage title={t('sessions.title')} lead={t('sessions.lead')}>
      <Card
        title={t('sessions.browsers')}
        description={t('sessions.browsersBody')}
        actions={
          <Button variant="outlined" compact disabled={others === 0} onClick={() => setAsk('others')}>
            {t('sessions.endOthers')}
          </Button>
        }
      >
        <RowList label={t('sessions.browsers')}>
          {sessions.map((session) => (
            <ListRow
              key={session.id}
              icon={isMobileDevice(session.device) ? SmartphoneIcon : MonitorIcon}
              title={deviceLabel(t, session.device) ?? t('sessions.unknownDevice')}
              description={`${session.ip} · ${t('sessions.lastUse', { date: format.dateTime(session.lastSeenAt) })}`}
              trailing={session.isCurrent ? <StatusChip label={t('sessions.current')} tone="primary" /> : undefined}
              actions={
                session.isCurrent ? undefined : (
                  <Button variant="text" compact onClick={() => router.delete(`/account/sessions/${session.id}`, { preserveScroll: true })}>
                    {t('sessions.end')}
                  </Button>
                )
              }
            />
          ))}
        </RowList>
      </Card>
      <Card
        title={t('sessions.apps')}
        description={t('sessions.appsBody')}
        actions={
          <Button variant="outlined" compact disabled={apps.length === 0} onClick={() => setAsk('apps')}>
            {t('sessions.endAllApps')}
          </Button>
        }
      >
        {apps.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('sessions.noApps')}</p>
        ) : (
          <RowList label={t('sessions.apps')}>
            {apps.map((app) => (
              <ListRow
                key={app.id}
                icon={MonitorSmartphoneIcon}
                title={app.name}
                description={app.lastUsedAt ? t('sessions.appUsed', { date: format.dateTime(app.lastUsedAt), ip: app.lastIp ?? '' }) : t('sessions.appNever')}
                actions={
                  <Button variant="text" compact onClick={() => router.delete(`/account/apps/${app.id}`, { preserveScroll: true })}>
                    {t('sessions.end')}
                  </Button>
                }
              />
            ))}
          </RowList>
        )}
      </Card>
      {ask ? (
        <ConfirmDialog
          title={t(ask === 'others' ? 'sessions.confirmOthers.title' : 'sessions.confirmApps.title')}
          description={t(ask === 'others' ? 'sessions.confirmOthers.body' : 'sessions.confirmApps.body')}
          confirmLabel={t(ask === 'others' ? 'sessions.endOthers' : 'sessions.endAllApps')}
          cancelLabel={t('common.cancel')}
          onCancel={() => setAsk(null)}
          onConfirm={() => {
            router.delete(ask === 'others' ? '/account/sessions' : '/account/apps', { preserveScroll: true, onFinish: () => setAsk(null) })
          }}
        />
      ) : null}
    </AccountPage>
  )
}
