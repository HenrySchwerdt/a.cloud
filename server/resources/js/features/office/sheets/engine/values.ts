import type { Cell, CellStyle } from '@/types/api'
import type { Locale } from './formula'
import { formatNumberValue } from './numberFormat'
import type { Value } from './state'

export type Shown = { text: string; align: 'left' | 'right' | 'center'; color?: string; error: boolean; number: boolean }

export function valueOf(cell: Cell | undefined, computed: Value | undefined): Value | null {
  if (!cell) return null
  if (cell.f !== undefined && computed !== undefined) return computed
  if (cell.e) return { error: cell.e }
  return cell.v ?? null
}

export function isEmptyValue(value: Value | null): boolean {
  return value === null || value === ''
}

export function showValue(value: Value | null, style: CellStyle | undefined, locale: Locale): Shown {
  if (value === null) return { text: '', align: 'left', error: false, number: false }
  if (typeof value === 'object') return { text: value.error, align: 'center', error: true, number: false }
  if (typeof value === 'boolean') return { text: value ? (locale === 'de' ? 'WAHR' : 'TRUE') : locale === 'de' ? 'FALSCH' : 'FALSE', align: 'center', error: false, number: false }
  if (typeof value === 'string') return { text: value, align: 'left', error: false, number: false }
  const formatted = formatNumberValue(value, style?.numFmt, locale)
  return { text: formatted.text, align: 'right', ...(formatted.color ? { color: formatted.color } : {}), error: false, number: true }
}

export function numeric(value: Value | null): number | null {
  return typeof value === 'number' ? value : null
}
