import type { CellStyle } from '@/types/api'
import { emptyPatch, patchOf } from '../model'
import { idOfCol, idOfRow } from './sheetData'
import type { SheetStore } from './SheetStore'

export function resizeAxis(store: SheetStore, kind: 'row' | 'col', index: number, size: number, final: boolean) {
  const data = store.sheet()
  const resized = kind === 'row' ? { ...data, rows: data.rows.with(index, size) } : { ...data, cols: data.cols.with(index, size) }
  if (!final || !store.state.writable) {
    store.updateData(resized)
    return
  }
  const patch = emptyPatch(store.state.activeId)
  if (kind === 'row') {
    const id = idOfRow(data, index)
    const info = { ...data.rowInfo[id], height: Math.round(size * 72 / 96 * 100) / 100 }
    patch.rows = { [id]: info }
    store.updateData({ ...resized, rowInfo: { ...data.rowInfo, [id]: info } })
  } else {
    const id = idOfCol(data, index)
    const info = { ...data.colInfo[id], width: Math.round(((size - 5) / 7) * 100) / 100 }
    patch.cols = { [id]: info }
    store.updateData({ ...resized, colInfo: { ...data.colInfo, [id]: info } })
  }
  store.emitPatch(patchOf(patch))
}

export function axisStyle(store: SheetStore, kind: 'row' | 'col', index: number): CellStyle | undefined {
  const data = store.sheet()
  const info = kind === 'row' ? data.rowInfo[idOfRow(data, index)] : data.colInfo[idOfCol(data, index)]
  return info?.s === undefined ? undefined : store.state.styles[info.s]
}

export function setAxisStyle(store: SheetStore, kind: 'row' | 'col', index: number, style: CellStyle) {
  const data = store.sheet()
  const patch = emptyPatch(store.state.activeId)
  const s = store.internStyle(style)
  if (kind === 'row') {
    const id = idOfRow(data, index)
    const info = { ...data.rowInfo[id], s }
    patch.rows = { [id]: info }
    store.updateData({ ...data, rowInfo: { ...data.rowInfo, [id]: info } })
  } else {
    const id = idOfCol(data, index)
    const info = { ...data.colInfo[id], s }
    patch.cols = { [id]: info }
    store.updateData({ ...data, colInfo: { ...data.colInfo, [id]: info } })
  }
  store.emitPatch(patchOf(patch))
}
