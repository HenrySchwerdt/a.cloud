import type { CellStyle } from '@/types/api'
import type { CommandHandlers } from '../commands/types'
import { insertAggregate } from './engine/aggregate'
import { clearContents } from './engine/editOps'
import { currencyCode, lessDecimals, moreDecimals } from './engine/formats'
import { activeStyle, applyStyle, clearFormatting, toggle } from './engine/formatOps'
import { selectEverything } from './engine/navigation'
import { deleteAxis, insertAxis, mergeSelection, setFrozen, unmergeSelection } from './engine/structureOps'
import type { SheetStore } from './engine/SheetStore'
import { insertChart } from './engine/charts'
import { toggleFilter } from './engine/filter'
import { sortSelection } from './engine/sort'
import { lastRange } from './engine/selection'

export function styleToggles(style: CellStyle): ReadonlySet<string> {
  const on = new Set<string>()
  if (style.font?.bold) on.add('bold')
  if (style.font?.italic) on.add('italic')
  if (style.font?.underline) on.add('underline')
  if (style.font?.strike) on.add('strike')
  if (style.align?.wrap) on.add('wrap')
  const horizontal = style.align?.horizontal
  if (horizontal === 'center') on.add('alignCenter')
  else if (horizontal === 'right') on.add('alignRight')
  else if (horizontal === 'justify') on.add('alignJustify')
  else if (horizontal === 'left') on.add('alignLeft')
  return on
}

export function sheetHandlers(store: SheetStore): CommandHandlers {
  const { locale } = store.state
  const flag = (read: (style: CellStyle) => boolean, key: 'bold' | 'italic' | 'underline' | 'strike') => () =>
    toggle(store, read, { font: { [key]: true } }, { font: { [key]: null } })
  const align = (value: string) => () => applyStyle(store, { align: { horizontal: value } })
  return {
    bold: flag((style) => style.font?.bold === true, 'bold'),
    italic: flag((style) => style.font?.italic === true, 'italic'),
    underline: flag((style) => style.font?.underline === true, 'underline'),
    strike: flag((style) => style.font?.strike === true, 'strike'),
    alignLeft: align('left'),
    alignCenter: align('center'),
    alignRight: align('right'),
    alignJustify: align('justify'),
    wrap: () => toggle(store, (style) => style.align?.wrap === true, { align: { wrap: true } }, { align: { wrap: null } }),
    currency: () => applyStyle(store, { numFmt: currencyCode(locale, 2) }),
    percent: () => toggle(store, (style) => style.numFmt === '0.00%', { numFmt: '0.00%' }, { numFmt: null }),
    decimalMore: () => applyStyle(store, { numFmt: moreDecimals(activeStyle(store).numFmt, locale) }),
    decimalLess: () => applyStyle(store, { numFmt: lessDecimals(activeStyle(store).numFmt, locale) }),
    clearFormat: () => clearFormatting(store),
    delete: () => clearContents(store),
    selectAll: () => selectEverything(store),
    sum: () => insertAggregate(store, 'SUM'),
    sortAsc: () => sortSelection(store, true),
    sortDesc: () => sortSelection(store, false),
    rowAbove: () => insertAxis(store, 'row', 'before'),
    rowBelow: () => insertAxis(store, 'row', 'after'),
    colLeft: () => insertAxis(store, 'col', 'before'),
    colRight: () => insertAxis(store, 'col', 'after'),
    rowDelete: () => deleteAxis(store, 'row'),
    colDelete: () => deleteAxis(store, 'col'),
    filter: () => toggleFilter(store),
    chart: () => { insertChart(store, 'bar') },
    chartLine: () => { insertChart(store, 'line') },
    dataValidation: () => store.set({ panel: 'validation' }),
    conditional: () => store.set({ panel: 'conditional' }),
    merge: () => mergeSelection(store, 'all'),
    unmerge: () => unmergeSelection(store),
    freezeNone: () => setFrozen(store, 0, 0),
    freezeRow: () => setFrozen(store, Math.min(lastRange(store.state.selection).top + 1, store.sheet().rowCount - 1), store.sheet().frozen.cols),
    freezeCol: () => setFrozen(store, store.sheet().frozen.rows, Math.min(lastRange(store.state.selection).left + 1, store.sheet().colCount - 1)),
  }
}
