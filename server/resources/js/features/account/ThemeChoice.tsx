import { ChoiceGroup } from '@/ui/kit'
import { useT } from '@/i18n'
import { Icon, type LucideIcon } from '@/ui/Icon'
import { setThemePreference, useThemePreference, type ThemePreference } from '@/ui/hooks/theme'
import { CheckIcon, ContrastIcon, MoonIcon, SunIcon } from 'lucide-react'

function isPreference(value: string | null): value is ThemePreference {
  return value === 'system' || value === 'light' || value === 'dark'
}

export function ThemeChoice() {
  const t = useT()
  const current = useThemePreference()
  const options: { id: ThemePreference; icon: LucideIcon; label: string }[] = [
    { id: 'system', icon: ContrastIcon, label: t('theme.system') },
    { id: 'light', icon: SunIcon, label: t('theme.light') },
    { id: 'dark', icon: MoonIcon, label: t('theme.dark') },
  ]
  return (
    <ChoiceGroup label={t('account.appearance.theme')} value={current}
      onChange={(next) => { if (isPreference(next)) setThemePreference(next) }}
      options={options.map((option) => ({ id: option.id, label: <><Icon icon={current === option.id ? CheckIcon : option.icon} size={18} />{option.label}</> }))} />
  )
}
