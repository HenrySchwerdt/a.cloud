import type { Cell, CellStyle } from '@/types/api'
import { MAX_COLUMNS } from './addr'
import type { SheetData } from './sheetData'
import type { SheetsState, Value } from './state'
import { BLANK_STYLE } from './styles'
import { valueOf } from './values'

export type Computed = ReadonlyMap<number, Value> | undefined

export function cellIn(data: SheetData | undefined, row: number, col: number): Cell | undefined {
  return data?.cells.get(row * MAX_COLUMNS + col)
}

export function valueIn(data: SheetData | undefined, computed: Computed, row: number, col: number): Value | null {
  return valueOf(cellIn(data, row, col), computed?.get(row * MAX_COLUMNS + col))
}

export function activeStyleOf(state: SheetsState): CellStyle {
  const cell = cellIn(state.data.get(state.activeId), state.selection.active.row, state.selection.active.col)
  return (cell?.s === undefined ? undefined : state.styles[cell.s]) ?? BLANK_STYLE
}
