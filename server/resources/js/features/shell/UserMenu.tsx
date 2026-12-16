import { useState } from 'react'
import { router } from '@inertiajs/react'
import type { Me } from '@/types/api'
import { useT } from '@/i18n'
import { LocaleSelect } from '@/i18n/LocaleSelect'
import { Avatar, AvatarButton } from '@/ui/Avatar'
import { Button } from '@/ui/Button'
import { Popover, PopoverContent, PopoverTrigger } from '@/ui/shadcn/popover'
import { Separator } from '@/ui/shadcn/separator'
import { GlobeIcon, LogOutIcon, UserCogIcon } from 'lucide-react'

export function UserMenu({ me }: { me: Me }) {
  const t = useT()
  const [open, setOpen] = useState(false)
  const label = t('user.menu', { name: me.displayName })
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <AvatarButton name={me.displayName} id={me.id} label={label} className="ml-1" />
      </PopoverTrigger>
      <PopoverContent align="end" aria-label={label} className="flex w-72 flex-col gap-1 p-2">
        <div className="flex items-center gap-3 px-2 py-2">
          <Avatar name={me.displayName} id={me.id} size={36} />
          <div className="min-w-0">
            <p className="truncate text-base font-medium">{me.displayName}</p>
            <p className="truncate text-sm text-muted-foreground">{me.email ?? me.username}</p>
          </div>
        </div>
        <Button href="/account" variant="outlined" block icon={UserCogIcon}>
          {t('user.manage')}
        </Button>
        <Separator className="my-1" />
        <div className="flex items-center gap-2 px-2 text-muted-foreground">
          <GlobeIcon className="size-4" />
          <LocaleSelect />
        </div>
        <Button block align="start" icon={LogOutIcon} onClick={() => router.post('/logout')}>
          {t('user.signOut')}
        </Button>
      </PopoverContent>
    </Popover>
  )
}
