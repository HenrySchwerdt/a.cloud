import { ChoiceGroup } from '@/ui/kit'
import { useT } from '@/i18n'
import { Icon, type IconName } from '@/ui/Icon'
import { setThemePreference, useThemePreference, type ThemePreference } from '@/ui/hooks/theme'

function isPreference(value: string | null): value is ThemePreference {
  return value === 'system' || value === 'light' || value === 'dark'
}

export function ThemeChoice() {
  const t = useT()
  const current = useThemePreference()
  const options: { id: ThemePreference; icon: IconName; label: string }[] = [
    { id: 'system', icon: 'contrast', label: t('theme.system') },
    { id: 'light', icon: 'light_mode', label: t('theme.light') },
    { id: 'dark', icon: 'dark_mode', label: t('theme.dark') },
  ]
  return (
    <ChoiceGroup label={t('account.appearance.theme')} value={current}
      onChange={(next) => { if (isPreference(next)) setThemePreference(next) }}
      options={options.map((option) => ({ id: option.id, label: <><Icon name={current === option.id ? 'check' : option.icon} size={18} />{option.label}</> }))} />
  )
}
