import { router } from '@inertiajs/react'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { DeletedAccountView } from '@/types/api'
import { useFormat, useT } from '@/i18n'

const keep = { preserveScroll: true, preserveState: true } as const

export function DeletedAccounts({ accounts }: { accounts: DeletedAccountView[] }) {
  const t = useT()
  const format = useFormat()
  if (accounts.length === 0) return null
  return (
    <Stack component="section" spacing={1} aria-label={t('admin.users.kept.title')} sx={{ mt: 4 }}>
      <Typography variant="h6" component="h2">
        {t('admin.users.kept.title')}
      </Typography>
      <Typography variant="body2" color="text.secondary">
        {t('admin.users.kept.lead')}
      </Typography>
      {accounts.map((account) => (
        <Card key={account.id} variant="outlined">
          <CardContent sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
            <Stack sx={{ flex: 1, minWidth: 220 }}>
              <Typography>{account.displayName}</Typography>
              <Typography variant="body2" color="text.secondary">
                {t('admin.users.kept.detail', { files: account.files, size: format.bytes(account.bytes), date: format.date(account.purgeAt) })}
              </Typography>
            </Stack>
            <Button variant="outlined" onClick={() => router.post(`/admin/users/${account.id}/restore`, {}, keep)}>
              {t('admin.users.kept.restore')}
            </Button>
            <Button color="error" onClick={() => router.delete(`/admin/users/${account.id}/purge`, keep)}>
              {t('admin.users.kept.purge')}
            </Button>
          </CardContent>
        </Card>
      ))}
    </Stack>
  )
}
