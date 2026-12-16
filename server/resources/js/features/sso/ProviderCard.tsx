import { useState } from 'react'
import { router } from '@inertiajs/react'
import Box from '@mui/material/Box'
import Card from '@mui/material/Card'
import Chip from '@mui/material/Chip'
import Typography from '@mui/material/Typography'
import type { ProviderView } from '@/types/api'
import { useT } from '@/i18n'
import { Button } from '@/ui/Button'
import { Dialog } from '@/ui/Dialog'
import { CopyField } from './CopyField'

export function ProviderCard({ provider, onEdit }: { provider: ProviderView; onEdit: () => void }) {
  const t = useT()
  const [removing, setRemoving] = useState(false)
  return (
    <Card sx={{ p: 2.5 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 2 }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="subtitle1">{provider.label}</Typography>
          <Typography variant="body2" color="text.secondary" noWrap>
            {provider.issuer}
          </Typography>
        </Box>
        <Chip size="small" label={provider.isEnabled ? t('admin.users.active') : t('admin.users.suspended')} sx={{ backgroundColor: provider.isEnabled ? 'primaryContainer.main' : 'surfaceContainerHigh' }} />
      </Box>
      <Box sx={{ display: 'grid', gap: 1.5, mb: 2 }}>
        <CopyField label={t('admin.sso.callbackLabel')} value={provider.callbackUrl} />
        <CopyField label={t('admin.sso.backchannelLabel')} value={provider.backchannelLogoutUrl} />
      </Box>
      <Box sx={{ display: 'flex', gap: 1 }}>
        <Button variant="tonal" icon="edit" onClick={onEdit}>
          {t('admin.sso.edit')}
        </Button>
        <Button onClick={() => setRemoving(true)}>{t('admin.sso.delete')}</Button>
      </Box>
      {removing ? (
        <Dialog
          open
          onOpenChange={(open) => (open ? undefined : setRemoving(false))}
          title={t('admin.sso.deleteTitle', { name: provider.label })}
          description={t('admin.sso.deleteBody')}
          actions={
            <>
              <Button onClick={() => setRemoving(false)}>{t('common.cancel')}</Button>
              <Button variant="danger" onClick={() => router.delete(`/admin/sso/providers/${provider.id}`, { preserveScroll: true, onSuccess: () => setRemoving(false) })}>
                {t('admin.sso.delete')}
              </Button>
            </>
          }
        />
      ) : null}
    </Card>
  )
}
