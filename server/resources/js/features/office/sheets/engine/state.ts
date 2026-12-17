import type { Cell, CellStyle, DefinedName } from '@/types/api'
import type { Pos, Range } from './addr'
import type { Locale } from './formula'
import type { SheetData } from './sheetData'
import type { Selection } from './selection'

export type Value = number | string | boolean | { error: string }
export type SheetMeta = { id: string; name: string; state: string; tabColor?: string }
export type EditSource = 'cell' | 'bar'
export type EditState = {
  pos: Pos
  sheetId: string
  text: string
  selStart: number
  selEnd: number
  source: EditSource
  mode: 'enter' | 'edit'
  pointAt: { start: number; end: number } | null
  suggestIndex: number
  suggestOff: boolean
}
export type Rect = { x: number; y: number; width: number; height: number }
export type Marching = { sheetId: string; ranges: readonly { top: number; left: number; bottom: number; right: number }[]; cut: boolean }

export type SheetsState = {
  locale: Locale
  styles: readonly CellStyle[]
  sheets: readonly SheetMeta[]
  data: ReadonlyMap<string, SheetData>
  computed: ReadonlyMap<string, ReadonlyMap<number, Value>>
  activeId: string
  selection: Selection
  scroll: { x: number; y: number }
  viewport: { width: number; height: number }
  edit: EditState | null
  marching: Marching | null
  zoom: number
  fillPreview: Range | null
  filterMenu: { col: number; x: number; y: number } | null
  chartMenu: string | null
  selectedChart: string | null
  notice: string | null
  panel: 'conditional' | 'validation' | 'chart' | null
  ready: boolean
  writable: boolean
  canUndo: boolean
  canRedo: boolean
}

export type CellEdit = { before: Cell | null; after: Cell | null }
export type HistoryEntry =
  | { kind: 'cells'; sheetId: string; cells: ReadonlyMap<number, CellEdit>; selection: Selection }
  | { kind: 'tabs'; before: TabSnapshot; after: TabSnapshot }
  | { kind: 'sheets'; before: ReadonlyMap<string, SheetData>; after: ReadonlyMap<string, SheetData>; selection: Selection }

export type TabSnapshot = {
  sheets: readonly SheetMeta[]
  data: ReadonlyMap<string, SheetData>
  activeId: string
  definedNames: readonly DefinedName[]
}
