import type { CellAlign, CellBorder, CellFont, CellStyle } from '@/types/api'

export type StylePatch = {
  numFmt?: string | null
  font?: Partial<{ [K in keyof CellFont]: CellFont[K] | null }>
  fill?: string | null
  border?: CellBorder | null
  align?: Partial<{ [K in keyof CellAlign]: CellAlign[K] | null }>
}

export const BLANK_STYLE: CellStyle = { numFmt: null, font: null, fill: null, border: null, align: null }

const STRING_KEYS = new Set(['name', 'color', 'horizontal', 'vertical'])
const NUMBER_KEYS = new Set(['size', 'indent'])
const BOOLEAN_KEYS = new Set(['bold', 'italic', 'underline', 'strike', 'wrap'])

function validEntry(key: string, value: unknown): boolean {
  if (STRING_KEYS.has(key)) return typeof value === 'string'
  if (NUMBER_KEYS.has(key)) return typeof value === 'number'
  if (BOOLEAN_KEYS.has(key)) return typeof value === 'boolean'
  return false
}

function mergeKeys(base: object | null, patch: object | undefined): Record<string, unknown> | null {
  if (!patch) return base ? { ...base } : null
  const next: Record<string, unknown> = { ...base }
  for (const [key, value] of Object.entries(patch)) {
    if (value === null || value === undefined || value === false) delete next[key]
    else if (validEntry(key, value)) next[key] = value
  }
  return Object.keys(next).length ? next : null
}

function asFont(value: Record<string, unknown> | null): CellFont | null {
  if (!value) return null
  const font: CellFont = {}
  if (typeof value.name === 'string') font.name = value.name
  if (typeof value.size === 'number') font.size = value.size
  if (typeof value.color === 'string') font.color = value.color
  if (value.bold === true) font.bold = true
  if (value.italic === true) font.italic = true
  if (value.underline === true) font.underline = true
  if (value.strike === true) font.strike = true
  return Object.keys(font).length ? font : null
}

function asAlign(value: Record<string, unknown> | null): CellAlign | null {
  if (!value) return null
  const align: CellAlign = {}
  if (typeof value.horizontal === 'string') align.horizontal = value.horizontal
  if (typeof value.vertical === 'string') align.vertical = value.vertical
  if (value.wrap === true) align.wrap = true
  if (typeof value.indent === 'number') align.indent = value.indent
  return Object.keys(align).length ? align : null
}

export function mergeStyle(base: CellStyle | undefined, patch: StylePatch): CellStyle {
  const current = base ?? BLANK_STYLE
  return {
    numFmt: patch.numFmt === undefined ? current.numFmt : patch.numFmt,
    font: asFont(mergeKeys(current.font, patch.font)),
    fill: patch.fill === undefined ? current.fill : patch.fill,
    border: patch.border === undefined ? current.border : patch.border,
    align: asAlign(mergeKeys(current.align, patch.align)),
  }
}

function sorted(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sorted)
  if (value === null || typeof value !== 'object') return value
  return Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([key, entry]) => [key, sorted(entry)]))
}

export function styleKey(style: CellStyle): string {
  return JSON.stringify(sorted(style))
}

export function isBlank(style: CellStyle): boolean {
  return !style.numFmt && !style.font && !style.fill && !style.border && !style.align
}
