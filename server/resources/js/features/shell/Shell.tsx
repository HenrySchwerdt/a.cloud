import { useState, type ReactNode } from 'react'
import { router, usePage } from '@inertiajs/react'
import AppBar from '@mui/material/AppBar'
import Box from '@mui/material/Box'
import Drawer from '@mui/material/Drawer'
import LinearProgress from '@mui/material/LinearProgress'
import Toolbar from '@mui/material/Toolbar'
import { useT } from '@/i18n'
import { IconButton } from '@/ui/Button'
import { BAR_SLOT, slotTarget } from '@/ui/hooks/slot'
import { useNavigating } from '@/ui/hooks/useNavigating'
import { useIsPhone, useIsTablet } from '@/ui/hooks/useMediaQuery'
import { Brand } from './Brand'
import { AppSwitcher, type SwitcherApp } from './AppSwitcher'
import { BottomNav, type BottomItem } from './BottomNav'
import { UserMenu } from './UserMenu'
import styles from './shell.module.css'
import { MenuIcon, SettingsIcon } from 'lucide-react'

type Props = {
  app: SwitcherApp
  apps: readonly SwitcherApp[]
  nav: ReactNode
  action?: ReactNode
  search?: ReactNode
  bottomItems?: readonly BottomItem[]
  fab?: ReactNode
  children: ReactNode
}

export function Shell({ app, apps, nav, action, search, bottomItems, fab, children }: Props) {
  const t = useT()
  const { url, props } = usePage()
  const wide = !useIsTablet()
  const phone = useIsPhone()
  const [openAt, setOpenAt] = useState<string | null>(null)
  const [collapsed, setCollapsed] = useState(false)
  const drawerOpen = openAt === url
  const navigating = useNavigating()
  const me = props.me
  const sidebar = (
    <Box component="aside" className={styles.sidebar}>
      {action ? <div className={styles.action}>{action}</div> : null}
      {nav}
    </Box>
  )
  return (
    <div className={styles.shell} data-app={app.id}>
      <a href="#main" className={styles.skip}>
        {t('app.skip')}
      </a>
      <AppBar position="relative" className={styles.topbar}>
        <Toolbar disableGutters className={styles.toolbar}>
          <IconButton icon={MenuIcon} label={t('app.menu')} onClick={() => (wide ? setCollapsed(!collapsed) : setOpenAt(drawerOpen ? null : url))} aria-expanded={wide ? !collapsed : drawerOpen} tipAlign="start" />
          {phone ? null : <Brand icon={app.icon} name={app.label} href={app.href} />}
          <div className={styles.search}>{search}</div>
          <div ref={slotTarget(BAR_SLOT)} className={styles.bar} />
          <div className={styles.end}>
            {me && !phone && app.id !== 'calendar' ? (
              <IconButton icon={SettingsIcon} label={t('app.settings')} onClick={() => router.visit('/account')} />
            ) : null}
            {me ? <AppSwitcher apps={apps} current={app.id} /> : null}
            {me ? <UserMenu me={me} /> : null}
          </div>
        </Toolbar>
        {navigating ? <LinearProgress className={styles.progress} /> : null}
      </AppBar>
      <div className={styles.body}>
        {wide ? (
          collapsed ? null : <Drawer variant="permanent" className={styles.drawer} slotProps={{ paper: { className: styles.paper } }}>
            {sidebar}
          </Drawer>
        ) : (
          <Drawer variant="temporary" open={drawerOpen} onClose={() => setOpenAt(null)} slotProps={{ paper: { className: styles.paper, sx: { width: 'min(320px, 86vw)', borderRadius: '0 8px 8px 0' } } }}>
            {sidebar}
          </Drawer>
        )}
        <main id="main" className={styles.content} tabIndex={-1}>
          {children}
        </main>
      </div>
      {phone && bottomItems ? <BottomNav items={bottomItems} label={t('app.bottomNav')} /> : null}
      {phone && fab ? <Box sx={{ position: 'fixed', right: 16, bottom: 88, zIndex: 'speedDial' }}>{fab}</Box> : null}
    </div>
  )
}
