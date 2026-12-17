import { Axis } from './axis'
import type { SheetData } from './sheetData'
import { adjustCells, shiftIndex, type StructureOp } from './structure'
import { adjustChartAnchors, adjustChartRefs, adjustFilter, adjustFormats, adjustFrozen, adjustValidations } from './structureRanges'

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
  return {
    ...data, cells,
    rowIds: op.axis === 'row' ? ids : data.rowIds,
    colIds: op.axis === 'col' ? ids : data.colIds,
    rows: op.axis === 'row' ? shiftAxis(data.rows, op) : data.rows,
    cols: op.axis === 'col' ? shiftAxis(data.cols, op) : data.cols,
    rowCount: op.axis === 'row' ? Math.max(1000, data.rowCount + (op.kind === 'insert' ? op.count : -op.count)) : data.rowCount,
    colCount: op.axis === 'col' ? Math.max(26, data.colCount + (op.kind === 'insert' ? op.count : -op.count)) : data.colCount,
    merges,
    frozen: adjustFrozen(data.frozen, op),
    autoFilter: data.autoFilter ? adjustFilter(data.autoFilter, op) : null,
    conditionalFormats: adjustFormats(data.conditionalFormats, op),
    dataValidations: adjustValidations(data.dataValidations, op),
    charts: data.charts.map((chart) => adjustChartAnchors(adjustChartRefs(chart, owner, owner, op), op)),
  }
}
