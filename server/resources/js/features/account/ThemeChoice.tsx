import { useT } from '@/i18n'
import { Segmented } from '@/ui/Segmented'
import { setThemePreference, useThemePreference, type ThemePreference } from '@/ui/hooks/theme'
import { ContrastIcon, MoonIcon, SunIcon } from 'lucide-react'

export function ThemeChoice() {
  const t = useT()
  return (
    <Segmented<ThemePreference>
      label={t('account.appearance.theme')}
      value={useThemePreference()}
      onChange={setThemePreference}
      options={[
        { id: 'system', icon: ContrastIcon, label: t('theme.system') },
        { id: 'light', icon: SunIcon, label: t('theme.light') },
        { id: 'dark', icon: MoonIcon, label: t('theme.dark') },
      ]}
    />
  )
}
