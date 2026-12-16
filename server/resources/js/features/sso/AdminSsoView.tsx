import { useState } from 'react'
import { router } from '@inertiajs/react'
import type { EnrolledUser, ProviderView, SsoSettings } from '@/types/api'
import { useT } from '@/i18n'
import { Button } from '@/ui/Button'
import { Card } from '@/ui/Card'
import { EmptyNote } from '@/ui/EmptyNote'
import { Switch } from '@/ui/Fields'
import { Page } from '@/ui/Page'
import { SettingRow } from '@/ui/SettingRow'
import { AdminSecurityCard } from './AdminSecurityCard'
import { ProviderCard } from './ProviderCard'
import { ProviderDialog } from './ProviderDialog'
import { draftOf, emptyDraft } from './draft'
import { PlusIcon } from 'lucide-react'

type Editing = { id: number | null; provider: ProviderView | null } | null

export function AdminSsoView({ providers, settings, enrolled }: { providers: ProviderView[]; settings: SsoSettings; enrolled: EnrolledUser[] }) {
  const t = useT()
  const [editing, setEditing] = useState<Editing>(null)
  const add = (
    <Button variant="filled" icon={PlusIcon} onClick={() => setEditing({ id: null, provider: null })}>
      {t('admin.sso.new')}
    </Button>
  )
  return (
    <Page title={t('admin.sso.title')} lead={t('admin.sso.lead')} width="narrow">
      <div className="grid gap-4">
        <Card title={t('admin.sso.providers')} description={t('admin.sso.providersBody')} actions={providers.length > 0 ? add : undefined}>
          {providers.length === 0 ? (
            <EmptyNote title={t('admin.sso.noneTitle')} action={add}>
              {t('admin.sso.none')}
            </EmptyNote>
          ) : (
            <div className="grid gap-3">
              {providers.map((provider) => (
                <ProviderCard key={provider.id} provider={provider} onEdit={() => setEditing({ id: provider.id, provider })} />
              ))}
            </div>
          )}
        </Card>
        <Card title={t('admin.sso.policy')} description={t('admin.sso.policyBody')}>
          <SettingRow title={t('admin.sso.only')} description={t('admin.sso.onlyHint')}>
            <Switch checked={settings.ssoOnly} label={t('admin.sso.only')} onChange={(checked) => router.put('/admin/sso/settings', { ssoOnly: checked, twoFactorPolicy: settings.twoFactorPolicy }, { preserveScroll: true })} />
          </SettingRow>
          <p className="text-sm text-muted-foreground">{t('admin.sso.internal', { state: settings.allowPrivateNetworks ? t('admin.sso.internal.on') : t('admin.sso.internal.off') })}</p>
        </Card>
        <AdminSecurityCard settings={settings} enrolled={enrolled} />
      </div>
      {editing ? <ProviderDialog key={editing.id ?? 'new'} id={editing.id} initial={editing.provider ? draftOf(editing.provider) : emptyDraft} callback={editing.provider?.callbackUrl ?? null} onClose={() => setEditing(null)} /> : null}
    </Page>
  )
}
