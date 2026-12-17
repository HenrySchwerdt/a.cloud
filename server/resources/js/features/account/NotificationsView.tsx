import { router } from '@inertiajs/react'
import type { NotificationPreference } from '@/types/api'
import { APPS } from '@/apps/registry'
import { useT } from '@/i18n'
import { Card } from '@/ui/Card'
import { Switch } from '@/ui/Fields'
import { ListRow, RowList } from '@/ui/ListRow'
import { AccountPage } from './AccountPage'

export function NotificationsView({ apps }: { apps: NotificationPreference[] }) {
  const t = useT()
  const labelOf = (app: string) => {
    const known = APPS.find((entry) => entry.id === app)
    return known ? t(known.label) : app
  }
  return (
    <AccountPage title={t('account.notifications.title')} lead={t('account.notifications.body')}>
      <Card label={t('account.notifications.title')}>
        <div className="px-4">
          <RowList label={t('account.notifications.title')}>
            {apps.map((entry) => (
              <ListRow
                key={entry.app}
                title={labelOf(entry.app)}
                trailing={<Switch checked={entry.enabled} label={labelOf(entry.app)} onChange={(enabled) => router.put('/account/notifications', { app: entry.app, enabled }, { preserveScroll: true, preserveState: true })} />}
              />
            ))}
          </RowList>
        </div>
      </Card>
      <p className="text-sm text-muted-foreground">{t('account.notifications.always')}</p>
    </AccountPage>
  )
}
