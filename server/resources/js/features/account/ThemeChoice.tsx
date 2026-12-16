import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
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
    <ToggleButtonGroup exclusive value={current} aria-label={t('account.appearance.theme')} onChange={(_event, next: string | null) => (isPreference(next) ? setThemePreference(next) : undefined)}>
      {options.map((option) => (
        <ToggleButton key={option.id} value={option.id} sx={{ gap: 1, px: 2 }}>
          <Icon name={current === option.id ? 'check' : option.icon} size={18} />
          {option.label}
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
  )
}
