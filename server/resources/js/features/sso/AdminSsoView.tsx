import { useState } from 'react'
import { router } from '@inertiajs/react'
import Box from '@mui/material/Box'
import Card from '@mui/material/Card'
import { Switch } from '@/ui/Fields'
import Typography from '@mui/material/Typography'
import type { EnrolledUser, ProviderView, SsoSettings } from '@/types/api'
import { useT } from '@/i18n'
import { Button } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import { AdminPage } from '@/features/admin'
import { AdminSecurityCard } from './AdminSecurityCard'
import { ProviderCard } from './ProviderCard'
import { ProviderDialog } from './ProviderDialog'
import { draftOf, emptyDraft } from './draft'
import { PlusIcon, UserLockIcon } from 'lucide-react'

type Editing = { id: number | null; provider: ProviderView | null } | null

export function AdminSsoView({ providers, settings, enrolled }: { providers: ProviderView[]; settings: SsoSettings; enrolled: EnrolledUser[] }) {
  const t = useT()
  const [editing, setEditing] = useState<Editing>(null)
  return (
    <AdminPage
      title={t('admin.sso.title')}
      lead={t('admin.sso.lead')}
      actions={
        <Button variant="filled" icon={PlusIcon} onClick={() => setEditing({ id: null, provider: null })}>
          {t('admin.sso.new')}
        </Button>
      }
    >
      <Box sx={{ display: 'grid', gap: 2, maxWidth: 760, mb: 3 }}>
        <Typography variant="subtitle1" component="h2">
          {t('admin.sso.providers')}
        </Typography>
        {providers.length === 0 ? (
          <Card sx={{ p: 3, display: 'flex', alignItems: 'center', gap: 2 }}>
            <Box component="span" sx={{ display: 'inline-flex', flex: 'none', color: 'text.secondary' }}><Icon icon={UserLockIcon} size={32} /></Box>
            <Typography color="text.secondary" sx={{ flex: 1 }}>
              {t('admin.sso.none')}
            </Typography>
          </Card>
        ) : (
          providers.map((provider) => <ProviderCard key={provider.id} provider={provider} onEdit={() => setEditing({ id: provider.id, provider })} />)
        )}
      </Box>
      <Card component="section" aria-label={t('admin.sso.policy')} sx={{ p: 2.5, maxWidth: 760 }}>
        <Typography variant="subtitle1" component="h2" sx={{ mb: 2 }}>
          {t('admin.sso.policy')}
        </Typography>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <Box sx={{ flex: 1 }}>
            <Typography variant="body1">{t('admin.sso.only')}</Typography>
            <Typography variant="body2" color="text.secondary">
              {t('admin.sso.onlyHint')}
            </Typography>
          </Box>
          <Switch
            checked={settings.ssoOnly}
            label={t('admin.sso.only')}
            onChange={(checked) => router.put('/admin/sso/settings', { ssoOnly: checked, twoFactorPolicy: settings.twoFactorPolicy }, { preserveScroll: true })}
          />
        </Box>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
          {t('admin.sso.internal', { state: settings.allowPrivateNetworks ? t('admin.sso.internal.on') : t('admin.sso.internal.off') })}
        </Typography>
      </Card>
      <AdminSecurityCard settings={settings} enrolled={enrolled} />
      {editing ? <ProviderDialog key={editing.id ?? 'new'} id={editing.id} initial={editing.provider ? draftOf(editing.provider) : emptyDraft} callback={editing.provider?.callbackUrl ?? null} onClose={() => setEditing(null)} /> : null}
    </AdminPage>
  )
}
