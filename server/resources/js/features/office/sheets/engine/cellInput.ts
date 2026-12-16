import type { Cell } from '@/types/api'
import { toCanonical, toDisplay, type Locale } from './formula'
import { generalText } from './numberFormat'

const DE_NUMBER = /^[+-]?(?:\d{1,3}(?:\.\d{3})+|\d+)(?:,\d+)?(?:[eE][+-]?\d+)?$/
const EN_NUMBER = /^[+-]?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?(?:[eE][+-]?\d+)?$/
const PLAIN_NUMBER = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/

export function parseNumber(text: string, locale: Locale): number | null {
  const trimmed = text.trim()
  if (trimmed === '') return null
  if (PLAIN_NUMBER.test(trimmed)) return Number(trimmed)
  const pattern = locale === 'de' ? DE_NUMBER : EN_NUMBER
  if (!pattern.test(trimmed)) return null
  const normal = locale === 'de' ? trimmed.replace(/\./g, '').replace(',', '.') : trimmed.replace(/,/g, '')
  const value = Number(normal)
  return Number.isFinite(value) ? value : null
}

export function styleOf(cell: Cell | undefined | null): { s?: number } {
  return cell?.s === undefined ? {} : { s: cell.s }
}

export function parseInput(text: string, locale: Locale, previous?: Cell | null): Cell | null {
  const style = styleOf(previous)
  if (text === '') return previous?.s === undefined ? null : style
  if (text.startsWith('=') && text.length > 1) return { ...style, f: toCanonical(text.slice(1), locale) }
  if (text.startsWith("'")) return { ...style, v: text.slice(1) }
  const upper = text.trim().toUpperCase()
  if (upper === 'TRUE' || upper === 'WAHR') return { ...style, v: true }
  if (upper === 'FALSE' || upper === 'FALSCH') return { ...style, v: false }
  const number = parseNumber(text, locale)
  if (number !== null) return { ...style, v: number }
  return { ...style, v: text }
}

export function editText(cell: Cell | undefined | null, locale: Locale): string {
  if (!cell) return ''
  if (cell.f !== undefined) return '=' + toDisplay(cell.f, locale)
  if (cell.e) return cell.e
  if (typeof cell.v === 'boolean') return cell.v ? (locale === 'de' ? 'WAHR' : 'TRUE') : locale === 'de' ? 'FALSCH' : 'FALSE'
  if (typeof cell.v === 'number') return generalText(cell.v, locale).includes('E') ? String(cell.v) : String(cell.v).replace('.', locale === 'de' ? ',' : '.')
  if (typeof cell.v === 'string') return /^\s*[-+]?[\d.,]+\s*$/.test(cell.v) || /^(true|false|wahr|falsch)$/i.test(cell.v.trim()) || cell.v.startsWith('=') ? "'" + cell.v : cell.v
  return ''
}
