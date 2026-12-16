import { useState, type ReactNode } from 'react'
import { Link, usePage } from '@inertiajs/react'
import AppBar from '@mui/material/AppBar'
import Box from '@mui/material/Box'
import Drawer from '@mui/material/Drawer'
import LinearProgress from '@mui/material/LinearProgress'
import Toolbar from '@mui/material/Toolbar'
import MuiIconButton from '@mui/material/IconButton'
import Tooltip from '@mui/material/Tooltip'
import { useT } from '@/i18n'
import { IconButton } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import { Logo } from '@/ui/Logo'
import { useNavigating } from '@/ui/hooks/useNavigating'
import { useIsPhone, useIsTablet } from '@/ui/hooks/useMediaQuery'
import { AppSwitcher, type SwitcherApp } from './AppSwitcher'
import { BottomNav, type BottomItem } from './BottomNav'
import { UserMenu } from './UserMenu'
import styles from './shell.module.css'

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
          {wide ? null : <IconButton icon="menu" label={t('app.menu')} onClick={() => setOpenAt(drawerOpen ? null : url)} aria-expanded={drawerOpen} tipAlign="start" />}
          {phone ? null : (
            <Link href="/files" className={styles.brand} aria-label={t('app.home', { product: props.product })}>
              <Logo product={props.product} suffix={app.label} />
            </Link>
          )}
          <div className={styles.search}>{search}</div>
          <div className={styles.end}>
            {me && !phone ? (
              <Tooltip title={t('app.settings')}>
                <MuiIconButton href="/account" aria-label={t('app.settings')}>
                  <Icon name="settings" />
                </MuiIconButton>
              </Tooltip>
            ) : null}
            {me ? <AppSwitcher apps={apps} current={app.id} /> : null}
            {me ? <UserMenu me={me} /> : null}
          </div>
        </Toolbar>
        {navigating ? <LinearProgress className={styles.progress} /> : null}
      </AppBar>
      <div className={styles.body}>
        {wide ? (
          <Drawer variant="permanent" className={styles.drawer} slotProps={{ paper: { className: styles.paper } }}>
            {sidebar}
          </Drawer>
        ) : (
          <Drawer variant="temporary" open={drawerOpen} onClose={() => setOpenAt(null)} slotProps={{ paper: { className: styles.paper, sx: { width: 'min(320px, 86vw)', borderRadius: '0 16px 16px 0' } } }}>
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
