import type { ReactNode } from 'react'
import { usePage } from '@inertiajs/react'
import AppBar from '@mui/material/AppBar'
import Toolbar from '@mui/material/Toolbar'
import { useT } from '@/i18n'
import { LogoMark } from '@/ui/Logo'
import { useIsPhone } from '@/ui/hooks/useMediaQuery'
import { AppSwitcher, type SwitcherApp } from './AppSwitcher'
import { BottomNav, type BottomItem } from './BottomNav'
import { Brand } from './Brand'
import { UserMenu } from './UserMenu'
import styles from './shell.module.css'

type Props = { apps: readonly SwitcherApp[]; bottomItems: readonly BottomItem[]; children: ReactNode }

export function HomeShell({ apps, bottomItems, children }: Props) {
  const t = useT()
  const { props } = usePage()
  const phone = useIsPhone()
  const me = props.me
  return (
    <div className={styles.shell} data-app="home">
      <a href="#main" className={styles.skip}>
        {t('app.skip')}
      </a>
      <AppBar position="relative" className={styles.topbar}>
        <Toolbar disableGutters className={styles.toolbar}>
          <Brand icon={<LogoMark size={28} />} name={props.product} href="/home" />
          <div className={styles.end}>
            {me ? <AppSwitcher apps={apps} current="home" /> : null}
            {me ? <UserMenu me={me} /> : null}
          </div>
        </Toolbar>
      </AppBar>
      <main id="main" className={styles.home} tabIndex={-1}>
        {children}
      </main>
      {phone ? <BottomNav items={bottomItems} label={t('app.bottomNav')} /> : null}
    </div>
  )
}
