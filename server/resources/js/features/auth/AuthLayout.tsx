import type { ReactNode } from 'react'
import { LocaleSelect } from '@/i18n/LocaleSelect'
import { useT } from '@/i18n'
import { IconButton } from '@/ui/Button'
import { LogoMark } from '@/ui/Logo'
import { setThemePreference } from '@/ui/hooks/theme'
import { useResolvedTheme } from '@/ui/hooks/useResolvedTheme'
import { MoonIcon, SunIcon } from 'lucide-react'

type Props = { title: string; subtitle?: string; children: ReactNode; hero?: ReactNode }

export function AuthLayout({ title, subtitle, children, hero }: Props) {
  const t = useT()
  const dark = useResolvedTheme() === 'dark'
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-background px-4 py-6 text-foreground">
      <main className="grid w-full max-w-sm gap-5 rounded-lg border border-border bg-background p-6">
        <div className="grid justify-items-center gap-2 text-center">
          <LogoMark size={40} />
          <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
          {subtitle ? <p className="text-sm text-muted-foreground">{subtitle}</p> : null}
          {hero}
        </div>
        {children}
      </main>
      <footer className="flex items-center gap-2">
        <LocaleSelect />
        <IconButton icon={dark ? SunIcon : MoonIcon} label={dark ? t('theme.light') : t('theme.dark')} onClick={() => setThemePreference(dark ? 'light' : 'dark')} />
      </footer>
    </div>
  )
}
