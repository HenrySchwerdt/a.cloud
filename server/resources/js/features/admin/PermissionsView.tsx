import { useT } from '@/i18n'
import { Callout } from '@/ui/Callout'
import { Card } from '@/ui/Card'
import { Page } from '@/ui/Page'

export function PermissionsView() {
  const t = useT()
  return (
    <Page title={t('admin.permissions.title')} lead={t('admin.permissions.lead')}>
      <div className="grid max-w-180 gap-4">
        <Callout title={t('admin.permissions.soonTitle')}>{t('admin.permissions.soon')}</Callout>
        <Card title={t('admin.permissions.todayTitle')} description={t('admin.permissions.todayBody')} />
      </div>
    </Page>
  )
}
