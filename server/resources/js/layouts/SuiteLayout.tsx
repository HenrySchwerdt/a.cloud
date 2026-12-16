import { Suspense, type ReactNode } from 'react'
import { Head, usePage } from '@inertiajs/react'
import { APPS, appForPath, visibleApps } from '@/apps/registry'
import { AppIcon, markUrl } from '@/apps/icons'
import { Shell, type SwitcherApp } from '@/features/shell'
import Box from '@mui/material/Box'
import { useT } from '@/i18n'
import { APP_SIGNALS, signalPath } from '@/ui/theme/signal'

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
    icon: (
      <Box component="span" sx={{ display: 'inline-flex', '& .MuiSvgIcon-root': { color: signalPath(APP_SIGNALS[entry.id] ?? 'indigo') } }}>
        <AppIcon app={entry.id} />
      </Box>
    ),
  })
  const { Nav, Search, Action, Fab, Extras } = app
  return (
    <>
    <Head>
      <link head-key="favicon" rel="icon" type="image/svg+xml" href={markUrl()} />
    </Head>
    <Shell
      app={describe(app)}
      apps={visibleApps(isAdmin, props.calls).map(describe)}
      nav={
        <Suspense fallback={null}>
          <Nav />
        </Suspense>
      }
      action={Action ? <Action /> : undefined}
      search={Search && path !== '/files/home' ? <Search /> : undefined}
      fab={Fab ? <Fab /> : undefined}
      bottomItems={app.bottomItems?.(path, t)}
    >
      {children}
      {Extras ? <Extras /> : null}
    </Shell>
    </>
  )
}
