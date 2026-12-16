import { toCanonical, toDisplay, type Locale } from '../engine/formula'

const CANONICAL_ERRORS: ReadonlyMap<string, string> = new Map([
  ['#WERT!', '#VALUE!'],
  ['#NV', '#N/A'],
  ['#ZAHL!', '#NUM!'],
  ['#BEZUG!', '#REF!'],
])

export type CalcLocale = Locale

export function modelArguments(locale: CalcLocale): [name: string, locale: string, timezone: string, language: string] {
  return ['Book', locale, 'UTC', locale]
}

export function numberInput(value: number, locale: CalcLocale): string {
  const text = String(value)
  return locale === 'de' ? text.replace('.', ',') : text
}

export function formulaInput(canonical: string, locale: CalcLocale): string {
  return `=${toDisplay(canonical, locale)}`
}

export function canonicalFormulaText(text: string, locale: CalcLocale): string {
  return locale === 'de' ? toCanonical(text, locale) : text
}

export function numberOutput(text: string, locale: CalcLocale): number {
  return Number(locale === 'de' ? text.replace(',', '.') : text)
}

export function booleanOutput(text: string): boolean {
  const upper = text.toUpperCase()
  return upper === 'TRUE' || upper === 'WAHR'
}

export function canonicalError(text: string): string {
  return CANONICAL_ERRORS.get(text) ?? text
}
