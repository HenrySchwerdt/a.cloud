import { useState } from 'react'
import { Link, router, usePage } from '@inertiajs/react'
import type { NotificationItem } from '@/types/api'
import { call } from '@/http/client'
import { useFormat, useT, type Translator } from '@/i18n'
import { deviceLabel } from '@/i18n/device'
import { IconButton } from '@/ui/Button'
import { Button } from '@/ui/Button'
import { notifyError } from '@/ui/hooks/snackbar'
import { Popover, PopoverContent, PopoverTrigger } from '@/ui/shadcn/popover'
import { cn } from '@/ui/shadcn/utils'
import { BellIcon, ShieldIcon, SquareCheckBigIcon } from 'lucide-react'

const PROJECT_KINDS = ['assigned', 'mentioned', 'commented', 'changed'] as const

function textOf(item: NotificationItem, t: Translator): string {
  const { details } = item
  if (item.source === 'account') {
    return item.kind === 'new_device' ? t('notices.newDevice', { device: deviceLabel(t, details.userAgent ?? '') ?? t('sessions.unknownDevice'), ip: details.address ?? '' }) : t('shell.notifications.account.generic')
  }
  const params = { actor: details.actor || '—', key: details.key ?? '', summary: details.summary ?? '' }
  const known = PROJECT_KINDS.find((kind) => kind === item.kind)
  return t(known ? `shell.notifications.project.${known}` : 'shell.notifications.project.generic', params)
}

function hrefOf(item: NotificationItem): string {
  return item.source === 'account' ? '/account/security' : '/projects/notifications'
}

export function Notifications() {
  const t = useT()
  const format = useFormat()
  const [open, setOpen] = useState(false)
  const feed = usePage().props.notifications
  const unread = feed?.unread ?? 0
  const items = feed?.items ?? []
  const readAll = async () => {
    try {
      if (items.some((item) => item.source === 'project' && !item.read)) await call<null>('post', '/projects/notices/read')
      if (items.some((item) => item.source === 'account' && !item.read)) await call<null>('post', '/account/notices/read')
      router.reload({ only: ['notifications'] })
    } catch {
      notifyError(t('error.generic'))
    }
  }
  const label = unread > 0 ? t('shell.notifications.unread', { count: unread }) : t('shell.notifications')
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <span className="relative inline-flex">
          <IconButton icon={BellIcon} label={label} />
          {unread > 0 ? <span aria-hidden className="absolute top-1 right-1 size-2 rounded-full bg-primary ring-2 ring-sidebar" /> : null}
        </span>
      </PopoverTrigger>
      <PopoverContent align="end" aria-label={t('shell.notifications')} className="w-80 p-0 sm:w-96">
        <div className="flex h-row items-center justify-between border-b border-border pr-1 pl-3">
          <h2 className="text-sm font-semibold">{t('shell.notifications')}</h2>
          {unread > 0 ? (
            <Button compact onClick={() => void readAll()}>
              {t('shell.notifications.readAll')}
            </Button>
          ) : null}
        </div>
        {items.length === 0 ? (
          <p className="px-3 py-6 text-center text-sm text-muted-foreground">{t('shell.notifications.none')}</p>
        ) : (
          <ul className="scroll-thin max-h-96 divide-y divide-border overflow-y-auto">
            {items.map((item) => (
              <li key={item.id}>
                <Link href={hrefOf(item)} onClick={() => setOpen(false)} className={cn('flex gap-3 px-3 py-2 text-sm text-foreground no-underline outline-none hover:bg-accent focus-visible:bg-accent', item.read && 'text-muted-foreground')}>
                  {item.source === 'account' ? <ShieldIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" /> : <SquareCheckBigIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />}
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm wrap-anywhere">{textOf(item, t)}</span>
                    <span className="block text-xs text-muted-foreground">{format.modified(item.at)}</span>
                  </span>
                  {item.read ? null : <span aria-hidden className="mt-1.5 size-2 shrink-0 rounded-full bg-primary" />}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  )
}
