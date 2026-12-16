import type { ReactNode } from 'react'
import { useState } from 'react'
import { Link } from '@inertiajs/react'
import { useT } from '@/i18n'
import { IconButton } from '@/ui/Button'
import { Popover, PopoverContent, PopoverTrigger } from '@/ui/shadcn/popover'
import { useRecent } from '@/ui/hooks/recentItems'
import { HistoryIcon, LayoutGridIcon } from 'lucide-react'

export type SwitcherApp = { id: string; href: string; label: string; icon: ReactNode }

type Props = { apps: readonly SwitcherApp[]; current: string }

export function AppSwitcher({ apps, current }: Props) {
  const t = useT()
  const [open, setOpen] = useState(false)
  const recent = useRecent().slice(0, 4)
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <IconButton icon={LayoutGridIcon} label={t('app.switcher')} tipAlign="end" />
      </PopoverTrigger>
      <PopoverContent align="end" aria-label={t('app.switcher')} className="w-80 p-2">
        <ul aria-label={t('app.switcher')} className="grid grid-cols-3 gap-1">
          {apps.map((app) => (
            <li key={app.id}>
              <Link
                href={app.href}
                onClick={() => setOpen(false)}
                aria-current={app.id === current ? 'page' : undefined}
                className="flex w-full flex-col items-center gap-2 rounded-md p-3 text-sm text-foreground no-underline outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring/40 aria-[current=page]:bg-accent"
              >
                {app.icon}
                <span className="truncate">{app.label}</span>
              </Link>
            </li>
          ))}
        </ul>
        {recent.length > 0 ? (
          <section aria-label={t('shell.recent')} className="mt-2 border-t border-border pt-2">
            <h3 className="px-2 pb-1 text-xs font-medium text-muted-foreground">{t('shell.recent')}</h3>
            <ul>
              {recent.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} onClick={() => setOpen(false)} className="flex h-control items-center gap-2 rounded-sm px-2 text-sm text-foreground no-underline outline-none hover:bg-accent focus-visible:bg-accent">
                    <HistoryIcon className="size-4 shrink-0 text-muted-foreground" />
                    <span className="truncate">{item.title}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </PopoverContent>
    </Popover>
  )
}
