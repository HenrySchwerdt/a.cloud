import type { ReactNode } from 'react'
import { LocaleSelect } from '@/i18n/LocaleSelect'
import { useT } from '@/i18n'
import { LogoMark } from '@/ui/Logo'
import { IconButton } from '@/ui/Button'
import { setThemePreference } from '@/ui/hooks/theme'
import { useResolvedTheme } from '@/ui/hooks/useResolvedTheme'
import styles from './AuthLayout.module.css'
import { MoonIcon, SunIcon } from 'lucide-react'

type Props = { title: string; subtitle?: string; children: ReactNode; hero?: ReactNode }

export function AuthLayout({ title, subtitle, children, hero }: Props) {
  const t = useT()
  const dark = useResolvedTheme() === 'dark'
  return (
    <div className={styles.page}>
      <main className={styles.card}>
        <div className={styles.head}>
          <LogoMark size={48} />
          <h1 className={styles.title}>{title}</h1>
          {subtitle ? <p className={styles.subtitle}>{subtitle}</p> : null}
          {hero}
        </div>
        {children}
      </main>
      <footer className={styles.footer}>
        <LocaleSelect />
        <IconButton
          icon={dark ? SunIcon : MoonIcon}
          label={dark ? t('theme.light') : t('theme.dark')}
          onClick={() => setThemePreference(dark ? 'light' : 'dark')}
        />
      </footer>
    </div>
  )
}

export { styles as authStyles }
