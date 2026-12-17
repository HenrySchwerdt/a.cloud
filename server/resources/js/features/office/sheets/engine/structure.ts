import type { Cell } from '@/types/api'
import { keyCol, keyRow, posKey } from './addr'
import { parseRef, refText, tokenize, type RefParts, type RefPart } from './formula'

export type StructureOp = { axis: 'row' | 'col'; kind: 'insert' | 'delete'; at: number; count: number }

export function shiftIndex(index: number, op: StructureOp): number | null {
  if (op.kind === 'insert') return index >= op.at ? index + op.count : index
  if (index < op.at) return index
  if (index < op.at + op.count) return null
  return index - op.count
}

function partOf(part: RefPart | null, op: StructureOp, isStart: boolean, isRange: boolean): RefPart | null | 'bad' {
  if (!part) return part
  if (op.kind === 'insert' || !isRange) {
    const index = shiftIndex(part.index, op)
    return index === null ? 'bad' : { ...part, index }
  }
  const end = op.at + op.count
  if (isStart) return { ...part, index: part.index < op.at ? part.index : part.index < end ? op.at : part.index - op.count }
  return { ...part, index: part.index < op.at ? part.index : part.index < end ? op.at - 1 : part.index - op.count }
}

function adjustCorner(corner: RefParts['from'], op: StructureOp, isStart: boolean, isRange: boolean) {
  const row = op.axis === 'row' ? partOf(corner.row, op, isStart, isRange) : corner.row
  const col = op.axis === 'col' ? partOf(corner.col, op, isStart, isRange) : corner.col
  return row === 'bad' || col === 'bad' ? null : { row, col }
}

export function adjustRefText(text: string, op: StructureOp): string {
  const parsed = parseRef(text)
  if (!parsed) return text
  const isRange = parsed.to !== null
  const from = adjustCorner(parsed.from, op, true, isRange)
  const to = parsed.to ? adjustCorner(parsed.to, op, false, true) : null
  if (!from || (isRange && !to)) return '#REF!'
  const index = (corner: typeof from) => (op.axis === 'row' ? corner.row?.index : corner.col?.index)
  const a = index(from)
  const b = to ? index(to) : undefined
  if (a !== undefined && b !== undefined && a > b) return '#REF!'
  return refText({ ...parsed, from, to })
}

function sheetOf(text: string): string | null {
  const bang = text.lastIndexOf('!')
  return bang < 0 ? null : text.slice(0, bang).replace(/^'|'$/g, '').replace(/''/g, "'")
}

export function adjustFormula(formula: string, owner: string, target: string, op: StructureOp): string {
  return tokenize(formula).map((token) => {
    if (token.kind !== 'ref') return token.text
    const sheet = sheetOf(token.text)
    return (sheet ?? owner) === target ? adjustRefText(token.text, op) : token.text
  }).join('')
}

export function adjustCells(cells: ReadonlyMap<number, Cell>, owner: string, target: string, op: StructureOp, moves: boolean): Map<number, Cell> {
  const out = new Map<number, Cell>()
  for (const [key, cell] of cells) {
    let next = cell
    if (cell.f !== undefined) next = { ...cell, f: adjustFormula(cell.f, owner, target, op) }
    if (!moves) {
      out.set(key, next)
      continue
    }
    const row = keyRow(key)
    const col = keyCol(key)
    const moved = op.axis === 'row' ? shiftIndex(row, op) : shiftIndex(col, op)
    if (moved === null) continue
    out.set(op.axis === 'row' ? posKey(moved, col) : posKey(row, moved), next)
  }
  return out
}
