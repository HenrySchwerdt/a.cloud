import { parseRangeRef, type Range } from './addr'
import { tokenize } from './formula'

export const REF_COLORS = ['#1a73e8', '#d93025', '#188038', '#e37400', '#9334e6', '#129eaf', '#d01884', '#795548'] as const

export type FormulaRef = { start: number; end: number; range: Range; sheet: string | null; color: string; text: string }

export function formulaRefs(text: string): FormulaRef[] {
  if (!text.startsWith('=')) return []
  const colors = new Map<string, string>()
  const out: FormulaRef[] = []
  for (const token of tokenize(text)) {
    if (token.kind !== 'ref') continue
    const bang = token.text.lastIndexOf('!')
    const sheet = bang < 0 ? null : token.text.slice(0, bang).replace(/^'|'$/g, '').replace(/''/g, "'")
    const range = parseRangeRef(token.text.slice(bang + 1).replace(/\$/g, ''))
    if (!range) continue
    const key = token.text.replace(/\$/g, '').toUpperCase()
    const color = colors.get(key) ?? REF_COLORS[colors.size % REF_COLORS.length] ?? REF_COLORS[0]
    colors.set(key, color)
    out.push({ start: token.start, end: token.end, range, sheet, color, text: token.text })
  }
  return out
}
