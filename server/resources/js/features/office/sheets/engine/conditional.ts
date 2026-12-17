import type { CfRule, CfStyle, ConditionalFormat } from '@/types/api'
import { parseRangeRef, posKey, type Range } from './addr'
import type { SheetData } from './sheetData'
import type { SheetStore } from './SheetStore'
import { cellText } from './filter'

const ranges = new WeakMap<ConditionalFormat, Range[]>()
const duplicates = new WeakMap<object, { computed: unknown; sets: Map<CfRule, Set<number>> }>()

export const PRESETS: readonly { id: string; style: CfStyle }[] = [
  { id: 'red', style: { fill: '#f4c7c3', color: '#a50e0e' } },
  { id: 'yellow', style: { fill: '#fce8b2', color: '#7f6003' } },
  { id: 'green', style: { fill: '#b7e1cd', color: '#0d652d' } },
  { id: 'blue', style: { fill: '#c9daf8', color: '#1c4587' } },
]

export function rangesOf(format: ConditionalFormat): Range[] {
  const known = ranges.get(format)
  if (known) return known
  const parsed = format.range.split(/\s+/).flatMap((part) => parseRangeRef(part) ?? [])
  ranges.set(format, parsed)
  return parsed
}

function inside(format: ConditionalFormat, row: number, col: number): boolean {
  return rangesOf(format).some((range) => row >= range.top && row <= range.bottom && col >= range.left && col <= range.right)
}

function literal(formula: string | undefined): number | string | null {
  if (formula === undefined) return null
  const trimmed = formula.trim()
  if (/^".*"$/.test(trimmed)) return trimmed.slice(1, -1).replace(/""/g, '"')
  const number = Number(trimmed.replace(',', '.'))
  return trimmed !== '' && Number.isFinite(number) ? number : null
}

function compare(value: unknown, text: string, operator: string, formulas: readonly string[]): boolean {
  const a = literal(formulas[0])
  const b = literal(formulas[1])
  if (a === null) return false
  const left = typeof value === 'number' ? value : text.toLowerCase()
  const right = typeof a === 'string' ? a.toLowerCase() : a
  if (typeof left !== typeof right) return false
  switch (operator) {
    case 'greaterThan': return left > right
    case 'greaterThanOrEqual': return left >= right
    case 'lessThan': return left < right
    case 'lessThanOrEqual': return left <= right
    case 'equal': return left === right
    case 'notEqual': return left !== right
    default: {
      if (b === null || typeof b !== typeof left) return false
      const inRange = left >= right && left <= b
      return operator === 'between' ? inRange : !inRange
    }
  }
}

function duplicateSet(store: SheetStore, data: SheetData, format: ConditionalFormat, rule: CfRule): Set<number> {
  const computed = store.state.computed.get(data.id)
  let entry = duplicates.get(data)
  if (!entry || entry.computed !== computed) {
    entry = { computed, sets: new Map() }
    duplicates.set(data, entry)
  }
  const known = entry.sets.get(rule)
  if (known) return known
  const counts = new Map<string, number[]>()
  for (const range of rangesOf(format)) {
    for (let row = range.top; row <= range.bottom; row++) {
      for (let col = range.left; col <= range.right; col++) {
        if (!data.cells.has(posKey(row, col))) continue
        const text = cellText(store, row, col)
        if (text === '') continue
        const keys = counts.get(text) ?? []
        keys.push(posKey(row, col))
        counts.set(text, keys)
      }
    }
  }
  const found = new Set<number>()
  for (const keys of counts.values()) if (keys.length > 1) keys.forEach((key) => found.add(key))
  entry.sets.set(rule, found)
  return found
}

export function conditionalStyle(store: SheetStore, data: SheetData, row: number, col: number): CfStyle | null {
  for (const format of data.conditionalFormats) {
    if (!inside(format, row, col)) continue
    for (const rule of format.rules) {
      if (rule.kind === 'duplicateValues') {
        if (duplicateSet(store, data, format, rule).has(posKey(row, col))) return rule.style
        continue
      }
      const text = cellText(store, row, col)
      if (text === '') continue
      if (rule.kind === 'containsText') {
        if (text.toLowerCase().includes((rule.text ?? '').toLowerCase())) return rule.style
      } else if (compare(store.valueAt(row, col), text, rule.operator ?? 'equal', rule.formulas ?? [])) return rule.style
    }
  }
  return null
}

export function setConditionalFormats(store: SheetStore, formats: readonly ConditionalFormat[]) {
  if (!store.state.writable) return
  const data = store.sheet()
  store.replaceSheets(new Map([[data.id, { ...data, conditionalFormats: formats }]]))
}

export function addRule(store: SheetStore, range: string, rule: CfRule) {
  const formats = store.sheet().conditionalFormats
  const index = formats.findIndex((format) => format.range === range)
  const next = index < 0 ? [...formats, { range, rules: [rule] }] : formats.map((format, at) => (at === index ? { ...format, rules: [...format.rules, rule] } : format))
  setConditionalFormats(store, next)
}

export function removeRule(store: SheetStore, formatIndex: number, ruleIndex: number) {
  const next = store.sheet().conditionalFormats.map((format, at) => (at === formatIndex ? { ...format, rules: format.rules.filter((_, i) => i !== ruleIndex) } : format)).filter((format) => format.rules.length)
  setConditionalFormats(store, next)
}
