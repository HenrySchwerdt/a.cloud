import { router } from '@inertiajs/react'
import Box from '@mui/material/Box'
import Card from '@mui/material/Card'
import List from '@mui/material/List'
import ListItem from '@mui/material/ListItem'
import ListItemAvatar from '@mui/material/ListItemAvatar'
import ListItemText from '@mui/material/ListItemText'
import Typography from '@mui/material/Typography'
import type { EnrolledUser, SsoSettings } from '@/types/api'
import { useT } from '@/i18n'
import { Avatar } from '@/ui/Avatar'
import { Button } from '@/ui/Button'
import { SelectField } from '@/ui/Fields'

type Props = { settings: SsoSettings; enrolled: EnrolledUser[] }

export function AdminSecurityCard({ settings, enrolled }: Props) {
  const t = useT()
  return (
    <Card component="section" aria-label={t('admin.twofactor.policy')} sx={{ p: 2.5, mt: 2, maxWidth: 760 }}>
      <Typography variant="subtitle1" component="h2" sx={{ mb: 2 }}>
        {t('admin.twofactor.title')}
      </Typography>
      <SelectField
        label={t('admin.twofactor.policy')}
        value={settings.twoFactorPolicy}
        onChange={(event) => router.put('/admin/sso/settings', { ...settings, twoFactorPolicy: event.target.value }, { preserveScroll: true })}
      >
        <option value="off">{t('admin.twofactor.off')}</option>
        <option value="optional">{t('admin.twofactor.optional')}</option>
        <option value="admins">{t('admin.twofactor.admins')}</option>
        <option value="all">{t('admin.twofactor.all')}</option>
      </SelectField>
      <Typography variant="subtitle2" component="h3" sx={{ mt: 3, mb: 0.5 }}>
        {t('admin.twofactor.enrolled')}
      </Typography>
      {enrolled.length === 0 ? (
        <Typography variant="body2" color="text.secondary">
          {t('admin.twofactor.nobody')}
        </Typography>
      ) : (
        <List disablePadding>
          {enrolled.map((user) => (
            <ListItem key={user.id} disableGutters secondaryAction={<Button variant="text" onClick={() => router.delete(`/admin/users/${user.id}/second-factor`, { preserveScroll: true })}>{t('admin.twofactor.reset')}</Button>}>
              <ListItemAvatar>
                <Avatar name={user.username} id={user.id} size={36} />
              </ListItemAvatar>
              <ListItemText primary={user.username} />
            </ListItem>
          ))}
        </List>
      )}
      <Box />
    </Card>
  )
}
