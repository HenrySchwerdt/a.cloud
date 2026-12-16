import { usePage } from '@inertiajs/react'
import { useT } from '@/i18n'
import { NavItem } from '@/ui/NavItem'
import styles from './account.module.css'

export function AccountNav() {
  const t = useT()
  const path = new URL(usePage().url, 'http://local').pathname
  return (
    <nav aria-label={t('app.account')} className={styles.nav}>
      <NavItem href="/account" icon="person" label={t('account.nav.profile')} active={path === '/account'} />
      <NavItem href="/account/security" icon="shield" label={t('account.nav.security')} active={path === '/account/security'} />
      <NavItem href="/account/sessions" icon="computer" label={t('account.nav.sessions')} active={path === '/account/sessions'} />
      <NavItem href="/account/agents" icon="code" label={t('account.nav.agents')} active={path === '/account/agents'} />
      <NavItem href="/account/apps" icon="devices" label={t('account.nav.apps')} active={path === '/account/apps'} />
    </nav>
  )
}
