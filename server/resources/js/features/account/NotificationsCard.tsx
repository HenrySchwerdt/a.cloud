import { router } from '@inertiajs/react'
import type { NotificationPreferenceView } from '@/types/api'
import { useT, type MessageKey } from '@/i18n'
import { Card } from '@/ui/Card'
import { Switch } from '@/ui/Fields'
import { SettingRow } from '@/ui/SettingRow'

const LABELS: Record<string, MessageKey> = {
  files: 'app.files',
  calendar: 'app.calendar',
  contacts: 'app.contacts',
  projects: 'app.projects',
  wiki: 'app.wiki',
  chat: 'app.chat',
  mail: 'app.mail',
  calls: 'app.meet',
}

export function NotificationsCard({ preferences }: { preferences: NotificationPreferenceView[] }) {
  const t = useT()
  const choose = (app: string, enabled: boolean) => router.put('/account/notifications', { app, enabled }, { preserveScroll: true, only: ['profile', 'notifications'] })
  return (
    <Card title={t('account.notifications.title')} description={t('account.notifications.body')}>
      {preferences.map((preference) => {
        const name = t(LABELS[preference.app] ?? 'app.files')
        return (
          <SettingRow key={preference.app} title={name}>
            <Switch label={t('account.notifications.from', { app: name })} checked={preference.enabled} onChange={(enabled) => choose(preference.app, enabled)} />
          </SettingRow>
        )
      })}
      <p className="text-sm text-muted-foreground">{t('account.notifications.always')}</p>
    </Card>
  )
}
