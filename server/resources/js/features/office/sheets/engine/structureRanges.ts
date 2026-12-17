import type { AutoFilter, Chart, ChartAnchor, ConditionalFormat, DataValidation } from '@/types/api'
import { parseRangeRef } from './addr'
import { adjustFormula, adjustRefText, shiftIndex, type StructureOp } from './structure'

export function adjustRangeList(text: string, op: StructureOp): string | null {
  const parts = text.split(/\s+/).filter(Boolean).map((part) => adjustRefText(part, op)).filter((part) => part !== '#REF!')
  return parts.length ? parts.join(' ') : null
}

export function adjustFilter(filter: AutoFilter, op: StructureOp): AutoFilter | null {
  const range = adjustRefText(filter.range, op)
  if (range === '#REF!') return null
  const before = parseRangeRef(filter.range)
  if (!before || op.axis === 'row') return { ...filter, range }
  const columns = filter.columns.flatMap((column) => {
    const index = shiftIndex(before.left + column.col, op)
    return index === null ? [] : [{ ...column, col: index - (parseRangeRef(range)?.left ?? before.left) }]
  })
  return { ...filter, range, columns }
}

export function adjustFormats(formats: readonly ConditionalFormat[], op: StructureOp): ConditionalFormat[] {
  return formats.flatMap((format) => {
    const range = adjustRangeList(format.range, op)
    return range === null ? [] : [{ ...format, range }]
  })
}

export function adjustValidations(validations: readonly DataValidation[], op: StructureOp): DataValidation[] {
  return validations.flatMap((validation) => {
    const range = adjustRangeList(validation.range, op)
    return range === null ? [] : [{ ...validation, range }]
  })
}

function anchorIndex(anchor: ChartAnchor, op: StructureOp): ChartAnchor {
  const index = op.axis === 'row' ? anchor.row : anchor.col
  const next = shiftIndex(index, op) ?? op.at
  return op.axis === 'row' ? { ...anchor, row: next } : { ...anchor, col: next }
}

export function adjustChartAnchors(chart: Chart, op: StructureOp): Chart {
  const from = anchorIndex(chart.from, op)
  const to = anchorIndex(chart.to, op)
  return { ...chart, from, to: op.axis === 'row' ? { ...to, row: Math.max(to.row, from.row + 1) } : { ...to, col: Math.max(to.col, from.col + 1) } }
}

export function adjustChartRefs(chart: Chart, owner: string, target: string, op: StructureOp): Chart {
  const follow = (ref: string) => adjustFormula(ref, owner, target, op)
  return {
    ...chart,
    ...(chart.categories ? { categories: follow(chart.categories) } : {}),
    series: chart.series.map((series) => ({ ...series, values: follow(series.values) })),
  }
}

export function adjustFrozen(frozen: { rows: number; cols: number }, op: StructureOp): { rows: number; cols: number } {
  const key = op.axis === 'row' ? 'rows' : 'cols'
  const count = frozen[key]
  const next = op.kind === 'insert' ? (op.at < count ? count + op.count : count) : count - Math.max(0, Math.min(count, op.at + op.count) - op.at)
  return { ...frozen, [key]: next }
}
