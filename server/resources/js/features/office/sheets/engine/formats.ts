import type { MessageKey } from '@/i18n'
import type { Locale } from './formula'
import { datePartsToSerial, formatNumberValue } from './numberFormat'

export type Preset = { id: string; label: MessageKey; code: (locale: Locale) => string | null; sample: number; separatorBefore?: boolean }

const EXAMPLE_DATE = datePartsToSerial(2008, 8, 26) + 0.66597

export const PRESETS: readonly Preset[] = [
  { id: 'auto', label: 'sheets.fmt.auto', code: () => null, sample: 1000.12 },
  { id: 'text', label: 'sheets.fmt.text', code: () => '@', sample: 1000.12 },
  { id: 'number', label: 'sheets.fmt.number', code: () => '#,##0.00', sample: 1000.12, separatorBefore: true },
  { id: 'percent', label: 'sheets.fmt.percent', code: () => '0.00%', sample: 0.1012 },
  { id: 'scientific', label: 'sheets.fmt.scientific', code: () => '0.00E+00', sample: 1000.12 },
  { id: 'currency', label: 'sheets.fmt.currency', code: (locale) => currencyCode(locale, 2), sample: 1000.12, separatorBefore: true },
  { id: 'currencyRounded', label: 'sheets.fmt.currencyRounded', code: (locale) => currencyCode(locale, 0), sample: 1000.12 },
  { id: 'date', label: 'sheets.fmt.date', code: (locale) => (locale === 'de' ? 'dd.mm.yyyy' : 'mm/dd/yyyy'), sample: EXAMPLE_DATE, separatorBefore: true },
  { id: 'time', label: 'sheets.fmt.time', code: () => 'hh:mm:ss', sample: EXAMPLE_DATE },
  { id: 'dateTime', label: 'sheets.fmt.dateTime', code: (locale) => (locale === 'de' ? 'dd.mm.yyyy hh:mm:ss' : 'mm/dd/yyyy hh:mm:ss'), sample: EXAMPLE_DATE },
]

export function currencyCode(locale: Locale, decimals: number): string {
  const digits = decimals > 0 ? `.${'0'.repeat(decimals)}` : ''
  return locale === 'de' ? `#,##0${digits} [$€-407]` : `[$$-409]#,##0${digits}`
}

export function example(preset: Preset, locale: Locale): string {
  return formatNumberValue(preset.sample, preset.code(locale), locale).text
}

export function activePreset(code: string | null | undefined, locale: Locale): string {
  const current = code ?? null
  return PRESETS.find((preset) => preset.code(locale) === current)?.id ?? 'custom'
}

export function decimalsOf(code: string | null | undefined): number {
  if (!code || /^general$/i.test(code)) return -1
  const match = /\.(0+)/.exec(code.split(';')[0] ?? '')
  return match ? (match[1] ?? '').length : 0
}

export function withDecimals(code: string | null | undefined, decimals: number, locale: Locale): string {
  const target = Math.max(0, Math.min(10, decimals))
  const base = !code || /^general$/i.test(code) ? '0' : code
  const section = base.split(';')[0] ?? base
  if (/[ymdhs]/i.test(section.replace(/"[^"]*"|\[[^\]]*\]/g, '')) || section === '@') return base
  const body = /[0#?][0#?,]*(\.[0#?]+)?/.exec(section)
  if (!body) return `0${target ? `.${'0'.repeat(target)}` : ''}`
  const integer = body[0].split('.')[0] ?? '0'
  const replaced = integer + (target ? `.${'0'.repeat(target)}` : '')
  void locale
  return section.replace(body[0], replaced)
}

export function moreDecimals(code: string | null | undefined, locale: Locale): string {
  return withDecimals(code, Math.max(0, decimalsOf(code)) + 1, locale)
}

export function lessDecimals(code: string | null | undefined, locale: Locale): string {
  return withDecimals(code, Math.max(0, decimalsOf(code) - 1), locale)
}
