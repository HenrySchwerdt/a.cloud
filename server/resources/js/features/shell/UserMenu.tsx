import { useState } from 'react'
import { router } from '@inertiajs/react'
import Button from '@mui/material/Button'
import ButtonBase from '@mui/material/ButtonBase'
import Divider from '@mui/material/Divider'
import Popover from '@mui/material/Popover'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { Me } from '@/types/api'
import { useT } from '@/i18n'
import { LocaleSelect } from '@/i18n/LocaleSelect'
import { Avatar } from '@/ui/Avatar'
import { Icon } from '@/ui/Icon'

export function UserMenu({ me }: { me: Me }) {
  const t = useT()
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  return (
    <>
      <ButtonBase onClick={(event) => setAnchor(event.currentTarget)} aria-label={t('user.menu', { name: me.displayName })} sx={{ borderRadius: '50%', p: '4px', ml: 0.5 }}>
        <Avatar name={me.displayName} id={me.id} size={32} />
      </ButtonBase>
      <Popover
        open={anchor !== null}
        anchorEl={anchor}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{ paper: { sx: { mt: 1, width: 320, borderRadius: '28px', backgroundColor: 'surfaceContainer', p: 2 } } }}
      >
        <Stack spacing={0.5} sx={{ alignItems: "center", pt: 1, pb: 2 }}>
          <Avatar name={me.displayName} id={me.id} size={64} />
          <Typography variant="subtitle1">{me.displayName}</Typography>
          <Typography variant="body2" color="text.secondary">
            {me.email ?? me.username}
          </Typography>
        </Stack>
        <Button href="/account" variant="outlined" fullWidth startIcon={<Icon name="manage_accounts" size={20} />} onClick={() => setAnchor(null)} sx={{ mb: 1 }}>
          {t('user.manage')}
        </Button>
        <Divider sx={{ my: 1 }} />
        <Stack direction="row" spacing={2} sx={{ alignItems: "center", px: 1, py: 0.5 }}>
          <Icon name="language" size={20} />
          <LocaleSelect />
        </Stack>
        <Button fullWidth onClick={() => router.post('/logout')} startIcon={<Icon name="logout" size={20} />} sx={{ justifyContent: 'flex-start', mt: 0.5 }}>
          {t('user.signOut')}
        </Button>
      </Popover>
    </>
  )
}
