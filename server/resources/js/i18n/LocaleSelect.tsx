import { Select } from '@/ui/kit'
import { LOCALES, setLocale, useLocale, useT, type Locale } from '.'

const NAMES: Record<Locale, string> = { en: 'English', de: 'Deutsch' }

export function LocaleSelect() {
  const locale = useLocale()
  const t = useT()
  return (
    <Select
      label={t('common.language')}
      value={locale}
      onChange={(code) => {
        const next = LOCALES.find((candidate) => candidate === code)
        if (next) setLocale(next)
      }}
      options={LOCALES.map((code) => ({ value: code, label: NAMES[code], text: NAMES[code] }))}
    />
  )
}
