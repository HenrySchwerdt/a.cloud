import { InlineSelect } from '@/ui/Fields'
import { LOCALES, setLocale, useLocale, useT, type Locale } from '.'

const NAMES: Record<Locale, string> = { en: 'English', de: 'Deutsch' }

export function LocaleSelect() {
  const locale = useLocale()
  const t = useT()
  return (
    <InlineSelect label={t('common.language')} value={locale} onChange={(event) => {
        const next = LOCALES.find((code) => code === event.target.value)
        if (next) setLocale(next)
      }}>
      {LOCALES.map((code) => (
        <option key={code} value={code}>
          {NAMES[code]}
        </option>
      ))}
    </InlineSelect>
  )
}
