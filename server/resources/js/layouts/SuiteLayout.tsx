import { Suspense, type ReactNode } from 'react'
import { usePage } from '@inertiajs/react'
import { APPS, appForPath, visibleApps } from '@/apps/registry'
import { AppIcon } from '@/apps/icons'
import { Shell, type SwitcherApp } from '@/features/shell'
import { useT } from '@/i18n'

export default function SuiteLayout({ children }: { children: ReactNode }) {
  const t = useT()
  const { url, props } = usePage()
  const path = new URL(url, 'http://local').pathname
  const app = appForPath(path)
  const isAdmin = props.me?.isAdmin === true
  const describe = (entry: (typeof APPS)[number]): SwitcherApp => ({
    id: entry.id,
    href: entry.home,
    label: t(entry.label),
    icon: <AppIcon app={entry.id} />,
  })
  const { Nav, Search, Action, Fab, Extras } = app
  return (
    <Shell
      app={describe(app)}
      apps={visibleApps(isAdmin).map(describe)}
      nav={
        <Suspense fallback={null}>
          <Nav />
        </Suspense>
      }
      action={Action ? <Action /> : undefined}
      search={Search ? <Search /> : undefined}
      fab={Fab ? <Fab /> : undefined}
      bottomItems={app.bottomItems?.(path, t)}
    >
      {children}
      {Extras ? <Extras /> : null}
    </Shell>
  )
}
