import { useState } from 'react'
import { router } from '@inertiajs/react'
import Divider from '@mui/material/Divider'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { Me } from '@/types/api'
import { useT } from '@/i18n'
import { LocaleSelect } from '@/i18n/LocaleSelect'
import { Avatar } from '@/ui/Avatar'
import { Icon } from '@/ui/Icon'
import { Button } from '@/ui/Button'
import { Pressable, Surface } from '@/ui/kit'
import { GlobeIcon, LogOutIcon, UserCogIcon } from 'lucide-react'

export function UserMenu({ me }: { me: Me }) {
  const t = useT()
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  return (
    <>
      <Pressable onClick={(event) => setAnchor(event.currentTarget)} aria-label={t('user.menu', { name: me.displayName })} sx={{ borderRadius: '50%', p: '4px', ml: 0.5 }}>
        <Avatar name={me.displayName} id={me.id} size={32} />
      </Pressable>
      <Surface open={anchor !== null} anchor={anchor} onClose={() => setAnchor(null)} placement="bottom-end" width={320} padding={16} rounded label={t('user.menu', { name: me.displayName })}>
        <Stack spacing={0.5} sx={{ alignItems: "center", pt: 1, pb: 2 }}>
          <Avatar name={me.displayName} id={me.id} size={64} />
          <Typography variant="subtitle1">{me.displayName}</Typography>
          <Typography variant="body2" color="text.secondary">
            {me.email ?? me.username}
          </Typography>
        </Stack>
        <Button href="/account" variant="outlined" block icon={UserCogIcon}>
          {t('user.manage')}
        </Button>
        <Divider sx={{ my: 1 }} />
        <Stack direction="row" spacing={2} sx={{ alignItems: "center", px: 1, py: 0.5 }}>
          <Icon icon={GlobeIcon} size={20} />
          <LocaleSelect />
        </Stack>
        <Button block align="start" icon={LogOutIcon} onClick={() => router.post('/logout')}>
          {t('user.signOut')}
        </Button>
      </Surface>
    </>
  )
}
