import type { Cell } from '@/types/api'
import { CellMap } from './CellMap'
import { tokenize } from './formula'

export const MAX_SHEET_NAME = 31
const FORBIDDEN = /[[\]:*?/\\]/
const PLAIN = /^[A-Za-z_][A-Za-z0-9_.]*$/
const LOOKS_LIKE_CELL = /^(?:[A-Za-z]{1,3}\d+|[Rr]\d*[Cc]\d*)$/

export type NameProblem = 'empty' | 'long' | 'characters' | 'taken' | 'edge'

export function nameProblem(name: string, others: readonly string[]): NameProblem | null {
  const trimmed = name.trim()
  if (!trimmed) return 'empty'
  if (trimmed.length > MAX_SHEET_NAME) return 'long'
  if (FORBIDDEN.test(trimmed)) return 'characters'
  if (trimmed.startsWith("'") || trimmed.endsWith("'")) return 'edge'
  if (others.some((other) => other.toLowerCase() === trimmed.toLowerCase())) return 'taken'
  return null
}

export function uniqueName(base: string, taken: readonly string[]): string {
  const known = new Set(taken.map((name) => name.toLowerCase()))
  const clip = (text: string) => text.slice(0, MAX_SHEET_NAME)
  if (!known.has(clip(base).toLowerCase())) return clip(base)
  for (let n = 2; ; n++) {
    const suffix = ` (${n})`
    const candidate = clip(base).slice(0, MAX_SHEET_NAME - suffix.length) + suffix
    if (!known.has(candidate.toLowerCase())) return candidate
  }
}

export function quoteSheet(name: string): string {
  return PLAIN.test(name) && !LOOKS_LIKE_CELL.test(name) ? name : `'${name.replace(/'/g, "''")}'`
}

function sheetPart(text: string): { sheet: string; rest: string } | null {
  const bang = text.lastIndexOf('!')
  if (bang < 0) return null
  return { sheet: text.slice(0, bang).replace(/^'|'$/g, '').replace(/''/g, "'"), rest: text.slice(bang + 1) }
}

function mapRefs(formula: string, replace: (sheet: string, rest: string) => string | null): string {
  return tokenize(formula).map((token) => {
    if (token.kind !== 'ref') return token.text
    const part = sheetPart(token.text)
    return (part && replace(part.sheet, part.rest)) ?? token.text
  }).join('')
}

export function renameInFormula(formula: string, from: string, to: string): string {
  return mapRefs(formula, (sheet, rest) => (sheet.toLowerCase() === from.toLowerCase() ? `${quoteSheet(to)}!${rest}` : null))
}

export function removeFromFormula(formula: string, name: string): string {
  return mapRefs(formula, (sheet) => (sheet.toLowerCase() === name.toLowerCase() ? '#REF!' : null))
}

export function mapFormulas(cells: ReadonlyMap<number, Cell>, change: (formula: string) => string, keepValues: boolean): ReadonlyMap<number, Cell> {
  const changes: [number, Cell][] = []
  for (const [key, cell] of cells) {
    if (cell.f === undefined) continue
    const next = change(cell.f)
    if (next === cell.f) continue
    const { v: _value, e: _error, ...rest } = cell
    changes.push([key, keepValues ? { ...cell, f: next } : { ...rest, f: next }])
  }
  return changes.length ? CellMap.from(cells).with(changes) : cells
}
