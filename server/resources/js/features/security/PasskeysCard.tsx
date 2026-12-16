import { useState } from 'react'
import { router } from '@inertiajs/react'
import Box from '@mui/material/Box'
import List from '@mui/material/List'
import ListItem from '@mui/material/ListItem'
import ListItemIcon from '@mui/material/ListItemIcon'
import ListItemText from '@mui/material/ListItemText'
import Typography from '@mui/material/Typography'
import type { SecurityOverview } from '@/types/api'
import { identityApi } from '@/http/identity'
import { useT } from '@/i18n'
import { Button, IconButton } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import { TextField } from '@/ui/Fields'
import { Card } from '@/features/account'
import { createPasskey } from '@/ui/hooks/passkey'
import { KeyRoundIcon, Trash2Icon } from 'lucide-react'

export function PasskeysCard({ security }: { security: SecurityOverview }) {
  const t = useT()
  const [name, setName] = useState('')
  const [failed, setFailed] = useState(false)
  const add = async () => {
    try {
      const credential = await createPasskey(await identityApi.registrationOptions())
      router.post('/account/security/passkeys', { name, credential }, { preserveScroll: true, onSuccess: () => setName('') })
    } catch {
      setFailed(true)
    }
  }
  return (
    <Card title={t('passkeys.title')}>
      <Box sx={{ display: 'grid', gap: 2 }}>
        {security.passkeys.length === 0 ? (
          <Typography variant="body2" color="text.secondary">
            {t('passkeys.none')}
          </Typography>
        ) : (
          <List disablePadding>
            {security.passkeys.map((passkey) => (
              <ListItem
                key={passkey.id}
                disableGutters
                secondaryAction={<IconButton icon={Trash2Icon} label={`${t('passkeys.remove')} ${passkey.name}`} onClick={() => router.delete(`/account/security/passkeys/${passkey.id}`, { preserveScroll: true })} />}
              >
                <ListItemIcon>
                  <Icon icon={KeyRoundIcon} size={24} />
                </ListItemIcon>
                <ListItemText primary={passkey.name} />
              </ListItem>
            ))}
          </List>
        )}
        <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'flex-start' }}>
          <Box sx={{ flex: 1 }}>
            <TextField label={t('passkeys.name')} value={name} onChange={(event) => setName(event.target.value)} error={failed ? t('passkeys.failed') : null} />
          </Box>
          <Button variant="tonal" onClick={() => void add()}>
            {t('passkeys.add')}
          </Button>
        </Box>
      </Box>
    </Card>
  )
}
