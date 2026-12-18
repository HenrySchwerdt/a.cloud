import { visibleApps } from '@/apps/registry'
import { AppIcon } from '@/apps/icons'
import { useT } from '@/i18n'
import { Tile } from '@/ui/Tile'

export function AppsRow({ isAdmin, calls, disabled }: { isAdmin: boolean; calls: boolean; disabled?: readonly string[] }) {
  const t = useT()
  return (
    <nav aria-label={t('home.apps')} className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-8">
      {visibleApps(isAdmin, calls, disabled)
        .filter((app) => app.id !== 'home')
        .map((app) => (
          <Tile key={app.id} href={app.home} flush className="flex h-control items-center gap-2 px-3 font-medium">
            <AppIcon app={app.id} size={16} />
            <span className="truncate">{t(app.label)}</span>
          </Tile>
        ))}
    </nav>
  )
}
