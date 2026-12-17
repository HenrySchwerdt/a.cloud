import type { SheetsModel } from '../model'
import { single } from './selection'
import type { SheetData } from './sheetData'
import type { SheetsState } from './state'
import type { Locale } from './formula'

export function initialState(model: SheetsModel, data: Map<string, SheetData>, options: { locale: Locale; writable: boolean }): SheetsState {
  const first = model.sheets.find((sheet) => sheet.id === model.activeSheet && sheet.state === 'visible') ?? model.sheets.find((sheet) => sheet.state === 'visible') ?? model.sheets[0]
  return {
    locale: options.locale, styles: model.styles,
    sheets: model.sheets.map((sheet) => ({ id: sheet.id, name: sheet.name, state: sheet.state, ...(sheet.tabColor ? { tabColor: sheet.tabColor } : {}) })),
    data, computed: new Map(), activeId: first?.id ?? '', selection: single({ row: 0, col: 0 }), scroll: { x: 0, y: 0 }, viewport: { width: 800, height: 600 },
    edit: null, marching: null, zoom: 1, fillPreview: null, filterMenu: null, chartMenu: null, selectedChart: null, notice: null, panel: null, ready: false, writable: options.writable, canUndo: false, canRedo: false,
  }
}
