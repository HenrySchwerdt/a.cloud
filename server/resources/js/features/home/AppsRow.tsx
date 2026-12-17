import { Link } from '@inertiajs/react'
import { visibleApps } from '@/apps/registry'
import { AppIcon } from '@/apps/icons'
import { useT } from '@/i18n'

export function AppsRow({ isAdmin, calls, disabled }: { isAdmin: boolean; calls: boolean; disabled?: readonly string[] }) {
  const t = useT()
  return (
    <nav aria-label={t('home.apps')} className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-8">
      {visibleApps(isAdmin, calls, disabled)
        .filter((app) => app.id !== 'home')
        .map((app) => (
          <Link key={app.id} href={app.home} className="flex h-control items-center gap-2 rounded-md border border-border px-3 text-sm font-medium text-foreground no-underline outline-none hover:bg-sidebar focus-visible:bg-accent">
            <AppIcon app={app.id} size={16} />
            <span className="truncate">{t(app.label)}</span>
          </Link>
        ))}
    </nav>
  )
}
