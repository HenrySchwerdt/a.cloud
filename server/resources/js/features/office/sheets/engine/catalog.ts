import { FUNCTION_PAIRS } from './functionNames'
import { CATALOG_TABLE } from './catalogData'
import type { Locale } from './formula'

export type FunctionInfo = { en: string; de: string; argsEn: readonly string[]; argsDe: readonly string[]; descEn: string; descDe: string }

const DE_NAME = new Map(FUNCTION_PAIRS.map(([en, de]) => [en, de]))

function splitArgs(text: string): string[] {
  return text === '' ? [] : text.split(',')
}

const DESCRIBED: FunctionInfo[] = CATALOG_TABLE.trim().split('\n').map((line) => {
  const [en = '', argsEn = '', argsDe = '', descDe = '', descEn = ''] = line.split('|')
  return { en, de: DE_NAME.get(en) ?? en, argsEn: splitArgs(argsEn), argsDe: splitArgs(argsDe), descEn, descDe }
})

const KNOWN = new Set(DESCRIBED.map((info) => info.en))
const PLAIN: FunctionInfo[] = FUNCTION_PAIRS.filter(([en]) => !KNOWN.has(en)).map(([en, de]) => ({ en, de, argsEn: [], argsDe: [], descEn: '', descDe: '' }))

export const CATALOG: readonly FunctionInfo[] = [...DESCRIBED, ...PLAIN]
const BY_NAME = new Map<string, FunctionInfo>(CATALOG.flatMap((info) => [[info.en, info], [info.de.toUpperCase(), info]]))

export function findFunction(name: string): FunctionInfo | null {
  return BY_NAME.get(name.toUpperCase()) ?? null
}

export const nameIn = (info: FunctionInfo, locale: Locale): string => (locale === 'de' ? info.de : info.en)
export const argsIn = (info: FunctionInfo, locale: Locale): readonly string[] => (locale === 'de' ? info.argsDe : info.argsEn)
export const descIn = (info: FunctionInfo, locale: Locale): string => (locale === 'de' ? info.descDe : info.descEn)
export const separator = (locale: Locale): string => (locale === 'de' ? '; ' : ', ')
