import type { DataValidation } from '@/types/api'
import { parseRangeRef, posKey, rangeContains, refLabel, type Range } from './addr'
import type { SheetData } from './sheetData'
import type { SheetStore } from './SheetStore'
import { lastRange } from './selection'
import { rangesOf } from './conditional'

export const VALIDATION_KINDS = ['list', 'whole', 'decimal', 'date', 'textLength', 'custom'] as const

const parsed = new WeakMap<DataValidation, Range[]>()

function rangesOfValidation(validation: DataValidation): Range[] {
  const known = parsed.get(validation)
  if (known) return known
  const ranges = rangesOf({ range: validation.range, rules: [] })
  parsed.set(validation, ranges)
  return ranges
}

export function validationAt(data: SheetData, row: number, col: number): DataValidation | null {
  return data.dataValidations.find((validation) => rangesOfValidation(validation).some((range) => rangeContains(range, row, col))) ?? null
}

function literalItems(formula: string): string[] | null {
  const trimmed = formula.trim()
  if (!/^".*"$/.test(trimmed)) return null
  return trimmed.slice(1, -1).replace(/""/g, '"').split(',').map((item) => item.trim()).filter((item) => item !== '')
}

export function listItems(store: SheetStore, validation: DataValidation): string[] {
  const formula = (validation.formulas ?? [])[0] ?? ''
  const literal = literalItems(formula)
  if (literal) return literal
  const bang = formula.lastIndexOf('!')
  const sheetName = bang < 0 ? store.state.sheets.find((sheet) => sheet.id === store.state.activeId)?.name : formula.slice(0, bang).replace(/^'|'$/g, '').replace(/''/g, "'")
  const sheet = store.state.sheets.find((entry) => entry.name.toLowerCase() === sheetName?.toLowerCase())
  const range = parseRangeRef(formula.slice(bang + 1).replace(/\$/g, ''))
  if (!sheet || !range) return []
  const out: string[] = []
  for (let row = range.top; row <= Math.min(range.bottom, range.top + 499); row++) {
    for (let col = range.left; col <= range.right; col++) {
      if (!store.state.data.get(sheet.id)?.cells.has(posKey(row, col))) continue
      const value = store.valueAt(row, col, sheet.id)
      if (value !== null && typeof value !== 'object') out.push(String(value))
    }
  }
  return out
}

function number(text: string): number | null {
  const value = Number(text.trim().replace(',', '.'))
  return text.trim() !== '' && Number.isFinite(value) ? value : null
}

function threshold(store: SheetStore, formula: string | undefined): number | null {
  if (formula === undefined) return null
  const direct = number(formula)
  if (direct !== null) return direct
  const range = parseRangeRef(formula.replace(/\$/g, ''))
  const value = range ? store.valueAt(range.top, range.left) : null
  return typeof value === 'number' ? value : null
}

function compares(operator: string, value: number, a: number, b: number | null): boolean {
  switch (operator) {
    case 'notBetween': return b === null || value < a || value > b
    case 'equal': return value === a
    case 'notEqual': return value !== a
    case 'greaterThan': return value > a
    case 'greaterThanOrEqual': return value >= a
    case 'lessThan': return value < a
    case 'lessThanOrEqual': return value <= a
    default: return b === null || (value >= a && value <= b)
  }
}

export function inputAllowed(store: SheetStore, validation: DataValidation, text: string): boolean {
  if (text === '') return validation.allowBlank
  if (validation.kind === 'list') return listItems(store, validation).some((item) => item.toLowerCase() === text.toLowerCase())
  if (validation.kind === 'custom') return true
  const a = threshold(store, validation.formulas?.[0])
  if (a === null) return true
  const b = threshold(store, validation.formulas?.[1])
  const operator = validation.operator ?? 'between'
  if (validation.kind === 'textLength') return compares(operator, text.length, a, b)
  const value = number(text)
  if (value === null) return false
  if (validation.kind === 'whole' && !Number.isInteger(value)) return false
  return compares(operator, value, a, b)
}

export function validationMessage(validation: DataValidation): string {
  return validation.error ?? ''
}

export function setValidations(store: SheetStore, validations: readonly DataValidation[]) {
  if (!store.state.writable) return
  const data = store.sheet()
  store.replaceSheets(new Map([[data.id, { ...data, dataValidations: validations }]]))
}

export function addValidation(store: SheetStore, validation: Omit<DataValidation, 'range'>, range: Range = lastRange(store.state.selection)) {
  const text = rangeText(range)
  const others = store.sheet().dataValidations.filter((entry) => entry.range !== text)
  setValidations(store, [...others, { ...validation, range: text }])
}

export function removeValidationAt(store: SheetStore, row: number, col: number) {
  const found = validationAt(store.sheet(), row, col)
  if (found) setValidations(store, store.sheet().dataValidations.filter((entry) => entry !== found))
}

function rangeText(range: Range): string {
  const first = refLabel(range.top, range.left)
  return range.top === range.bottom && range.left === range.right ? first : `${first}:${refLabel(range.bottom, range.right)}`
}
