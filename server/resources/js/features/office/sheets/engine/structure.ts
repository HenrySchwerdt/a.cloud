import type { Cell } from '@/types/api'
import { keyCol, keyRow, posKey } from './addr'
import { Axis } from './axis'
import { parseRef, refText, tokenize, type RefParts, type RefPart } from './formula'
import type { SheetData } from './sheetData'

export type StructureOp = { axis: 'row' | 'col'; kind: 'insert' | 'delete'; at: number; count: number }

function shiftIndex(index: number, op: StructureOp): number | null {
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

function spliceIds(ids: readonly string[], op: StructureOp, total: number, prefix: string, fresh: () => string): string[] {
  const full = Array.from({ length: Math.max(total, ids.length, op.at + op.count) }, (_, index) => ids[index] ?? `${prefix}${index + 1}`)
  if (op.kind === 'delete') return [...full.slice(0, op.at), ...full.slice(op.at + op.count)]
  return [...full.slice(0, op.at), ...Array.from({ length: op.count }, fresh), ...full.slice(op.at)]
}

function shiftAxis(axis: Axis, op: StructureOp): Axis {
  const next = new Map<number, number>()
  for (const [index, size] of axis.sizes()) {
    const moved = shiftIndex(index, op)
    if (moved !== null) next.set(moved, size)
  }
  return new Axis(axis.base, next)
}

export type Fresh = (prefix: string) => string

export function transformSheet(data: SheetData, owner: string, op: StructureOp, fresh: Fresh): SheetData {
  const cells = adjustCells(data.cells, owner, owner, op, true)
  const prefix = op.axis === 'row' ? 'r' : 'c'
  const ids = spliceIds(op.axis === 'row' ? data.rowIds : data.colIds, op, op.axis === 'row' ? data.rowCount : data.colCount, prefix, () => fresh(prefix))
  const merges = data.merges.flatMap((merge) => {
    const a = op.axis === 'row' ? shiftIndex(merge.top, op) : shiftIndex(merge.left, op)
    const bRaw = op.axis === 'row' ? merge.bottom : merge.right
    const b = shiftIndex(bRaw, op)
    if (op.kind === 'delete' && (a === null || b === null)) return []
    const from = a ?? 0
    const to = b ?? 0
    return op.axis === 'row' ? [{ ...merge, top: from, bottom: to }] : [{ ...merge, left: from, right: to }]
  })
  const frozen = op.axis === 'row' ? { ...data.frozen, rows: op.kind === 'insert' && op.at < data.frozen.rows ? data.frozen.rows + op.count : data.frozen.rows } : data.frozen
  return {
    ...data, cells,
    rowIds: op.axis === 'row' ? ids : data.rowIds,
    colIds: op.axis === 'col' ? ids : data.colIds,
    rows: op.axis === 'row' ? shiftAxis(data.rows, op) : data.rows,
    cols: op.axis === 'col' ? shiftAxis(data.cols, op) : data.cols,
    rowCount: op.axis === 'row' ? Math.max(1000, data.rowCount + (op.kind === 'insert' ? op.count : -op.count)) : data.rowCount,
    colCount: op.axis === 'col' ? Math.max(26, data.colCount + (op.kind === 'insert' ? op.count : -op.count)) : data.colCount,
    merges, frozen,
  }
}
