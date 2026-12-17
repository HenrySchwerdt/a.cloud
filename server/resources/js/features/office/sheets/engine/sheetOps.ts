import type { Sheet } from '@/types/api'
import type { Input, ToWorker } from '../calc/protocol'
import { toInput } from './calcInput'
import { emptyChange, emptyPatch, type SheetsChange } from '../model'
import { keyCol, keyRow } from './addr'
import { diffSheet, isEmptyPatch, wireMerges } from './diff'
import { loadSheet, wireKey, type SheetData } from './sheetData'
import { mapFormulas, nameProblem, removeFromFormula, renameInFormula, uniqueName, type NameProblem } from './sheetRefs'
import type { SheetStore } from './SheetStore'
import type { SheetMeta, TabSnapshot } from './state'

function freshId(sheets: readonly SheetMeta[]): string {
  const numbers = sheets.map((sheet) => /^s(\d+)$/.exec(sheet.id)?.[1]).map((digits) => (digits === undefined ? 0 : Number(digits)))
  return `s${Math.max(0, ...numbers) + 1}`
}

export function blankSheet(id: string, name: string): Sheet {
  return { id, name, state: 'visible', rowIds: [], colIds: [], cells: {}, rows: {}, cols: {}, merges: [], frozen: { rows: 0, cols: 0 }, showGrid: true, defaultRowHeight: 15, defaultColWidth: 8.43 }
}

export function wireSheet(meta: SheetMeta, data: SheetData): Sheet {
  const cells: Sheet['cells'] = {}
  for (const [key, cell] of data.cells) cells[wireKey(data, keyRow(key), keyCol(key))] = cell
  return {
    id: meta.id, name: meta.name, state: meta.state, ...(meta.tabColor ? { tabColor: meta.tabColor } : {}),
    rowIds: [...data.rowIds], colIds: [...data.colIds], cells, rows: { ...data.rowInfo }, cols: { ...data.colInfo },
    merges: wireMerges(data), frozen: data.frozen, showGrid: true,
    ...(data.autoFilter ? { autoFilter: data.autoFilter } : {}), conditionalFormats: [...data.conditionalFormats], charts: [], dataValidations: [...data.dataValidations],
    defaultRowHeight: data.rows.base === 21 ? 15 : data.rows.base * 72 / 96,
    defaultColWidth: data.cols.base === 100 ? 8.43 : (data.cols.base - 5) / 7,
  }
}

export function tabsChange(before: TabSnapshot, after: TabSnapshot): SheetsChange {
  const beforeIds = before.sheets.map((sheet) => sheet.id)
  const afterIds = after.sheets.map((sheet) => sheet.id)
  const change = emptyChange()
  change.removedSheets = beforeIds.filter((id) => !afterIds.includes(id))
  for (const meta of after.sheets) {
    const data = after.data.get(meta.id)
    if (!beforeIds.includes(meta.id) && data) change.addedSheets.push(wireSheet(meta, data))
  }
  for (const meta of after.sheets) {
    const old = before.sheets.find((sheet) => sheet.id === meta.id)
    const oldData = before.data.get(meta.id)
    const data = after.data.get(meta.id)
    if (!old || !oldData || !data) continue
    const patch = oldData === data ? emptyPatch(meta.id) : diffSheet(oldData, data)
    if (old.name !== meta.name) patch.name = meta.name
    if (old.state !== meta.state) patch.state = meta.state
    if ((old.tabColor ?? '') !== (meta.tabColor ?? '')) patch.tabColor = meta.tabColor ?? ''
    if (!isEmptyPatch(patch) || patch.name !== null || patch.state !== null || patch.tabColor !== null) change.sheets.push(patch)
  }
  if (change.addedSheets.length || change.removedSheets.length || beforeIds.join() !== afterIds.join()) change.sheetOrder = afterIds
  if (JSON.stringify(before.definedNames) !== JSON.stringify(after.definedNames)) change.definedNames = [...after.definedNames]
  change.activeSheet = after.activeId
  return change
}

export function defaultSheetName(template: string, taken: readonly string[]): string {
  const used = new Set(taken.map((name) => name.toLowerCase()))
  for (let n = taken.length + 1; ; n++) {
    const name = template.replace('{n}', String(n))
    if (!used.has(name.toLowerCase())) return name
  }
}

function names(store: SheetStore, except?: string): string[] {
  return store.state.sheets.filter((sheet) => sheet.id !== except).map((sheet) => sheet.name)
}

function visibleIds(sheets: readonly SheetMeta[]): string[] {
  return sheets.filter((sheet) => sheet.state === 'visible').map((sheet) => sheet.id)
}

export function canRemove(sheets: readonly SheetMeta[], id: string): boolean {
  return visibleIds(sheets).some((other) => other !== id)
}

function replaced(snapshot: TabSnapshot, sheets: readonly SheetMeta[], activeId = snapshot.activeId): TabSnapshot {
  return { ...snapshot, sheets, activeId }
}

export function addSheet(store: SheetStore, name: string): string | null {
  if (!store.state.writable) return null
  const snapshot = store.snapshot()
  const id = freshId(snapshot.sheets)
  const unique = uniqueName(name, names(store))
  const data = new Map(snapshot.data).set(id, loadSheet(blankSheet(id, unique)))
  store.changeTabs({ ...replaced(snapshot, [...snapshot.sheets, { id, name: unique, state: 'visible' }], id), data })
  return id
}

export function renameSheet(store: SheetStore, id: string, name: string): NameProblem | null {
  const meta = store.state.sheets.find((sheet) => sheet.id === id)
  const trimmed = name.trim()
  if (!meta || trimmed === meta.name) return null
  const problem = nameProblem(trimmed, names(store, id))
  if (problem) return problem
  const snapshot = store.snapshot()
  const data = new Map<string, SheetData>()
  for (const [sheetId, sheet] of snapshot.data) data.set(sheetId, { ...sheet, cells: mapFormulas(sheet.cells, (formula) => renameInFormula(formula, meta.name, trimmed), true) })
  const definedNames = snapshot.definedNames.map((entry) => ({ ...entry, ref: renameInFormula(entry.ref, meta.name, trimmed) }))
  const sheets = snapshot.sheets.map((sheet) => (sheet.id === id ? { ...sheet, name: trimmed } : sheet))
  store.changeTabs({ ...replaced(snapshot, sheets), data: keepSame(snapshot.data, data), definedNames })
  return null
}

function keepSame(before: ReadonlyMap<string, SheetData>, after: Map<string, SheetData>): Map<string, SheetData> {
  for (const [id, sheet] of after) {
    const old = before.get(id)
    if (old && old.cells === sheet.cells) after.set(id, old)
  }
  return after
}

export function deleteSheet(store: SheetStore, id: string) {
  const snapshot = store.snapshot()
  const meta = snapshot.sheets.find((sheet) => sheet.id === id)
  if (!meta || !store.state.writable || snapshot.sheets.length < 2 || !canRemove(snapshot.sheets, id)) return
  const sheets = snapshot.sheets.filter((sheet) => sheet.id !== id)
  const data = new Map<string, SheetData>()
  for (const [sheetId, sheet] of snapshot.data) {
    if (sheetId !== id) data.set(sheetId, { ...sheet, cells: mapFormulas(sheet.cells, (formula) => removeFromFormula(formula, meta.name), false) })
  }
  const definedNames = snapshot.definedNames.filter((entry) => entry.sheet !== id).map((entry) => ({ ...entry, ref: removeFromFormula(entry.ref, meta.name) }))
  let activeId = snapshot.activeId
  if (activeId === id) {
    const index = snapshot.sheets.findIndex((sheet) => sheet.id === id)
    const next = [...snapshot.sheets.slice(index + 1), ...snapshot.sheets.slice(0, index).reverse()].find((sheet) => sheet.state === 'visible')
    activeId = next?.id ?? sheets[0]?.id ?? ''
  }
  store.changeTabs({ sheets, data: keepSame(snapshot.data, data), activeId, definedNames })
}

export function moveSheet(store: SheetStore, id: string, target: number) {
  const snapshot = store.snapshot()
  const from = snapshot.sheets.findIndex((sheet) => sheet.id === id)
  const to = Math.max(0, Math.min(snapshot.sheets.length - 1, target))
  if (from < 0 || from === to || !store.state.writable) return
  const sheets = [...snapshot.sheets]
  const [moved] = sheets.splice(from, 1)
  if (moved) sheets.splice(to, 0, moved)
  store.changeTabs(replaced(snapshot, sheets))
}

export function moveSheetBy(store: SheetStore, id: string, delta: -1 | 1) {
  const sheets = store.state.sheets
  const visible = visibleIds(sheets)
  const neighbour = visible[visible.indexOf(id) + delta]
  if (neighbour === undefined) return
  moveSheet(store, id, sheets.findIndex((sheet) => sheet.id === neighbour))
}

export function duplicateSheet(store: SheetStore, id: string, template: string) {
  const snapshot = store.snapshot()
  const meta = snapshot.sheets.find((sheet) => sheet.id === id)
  const source = snapshot.data.get(id)
  if (!meta || !source || !store.state.writable) return
  const copyId = freshId(snapshot.sheets)
  const name = uniqueName(template.replace('{name}', meta.name), names(store))
  const index = snapshot.sheets.findIndex((sheet) => sheet.id === id)
  const sheets = [...snapshot.sheets]
  sheets.splice(index + 1, 0, { id: copyId, name, state: 'visible', ...(meta.tabColor ? { tabColor: meta.tabColor } : {}) })
  store.changeTabs({ ...replaced(snapshot, sheets, copyId), data: new Map(snapshot.data).set(copyId, { ...source, id: copyId }) })
}

export function setTabColor(store: SheetStore, id: string, color: string | null) {
  const snapshot = store.snapshot()
  if (!store.state.writable) return
  const sheets = snapshot.sheets.map((sheet) => {
    if (sheet.id !== id) return sheet
    const { tabColor: _old, ...rest } = sheet
    return color ? { ...rest, tabColor: color } : rest
  })
  store.changeTabs(replaced(snapshot, sheets))
}

export function hideSheet(store: SheetStore, id: string) {
  const snapshot = store.snapshot()
  if (!store.state.writable || !canRemove(snapshot.sheets, id)) return
  const index = snapshot.sheets.findIndex((sheet) => sheet.id === id)
  const sheets = snapshot.sheets.map((sheet) => (sheet.id === id ? { ...sheet, state: 'hidden' } : sheet))
  let activeId = snapshot.activeId
  if (activeId === id) {
    const next = [...sheets.slice(index + 1), ...sheets.slice(0, index).reverse()].find((sheet) => sheet.state === 'visible')
    activeId = next?.id ?? activeId
  }
  store.changeTabs(replaced(snapshot, sheets, activeId))
}

export function showSheet(store: SheetStore, id: string) {
  const snapshot = store.snapshot()
  if (!store.state.writable) return
  store.changeTabs(replaced(snapshot, snapshot.sheets.map((sheet) => (sheet.id === id ? { ...sheet, state: 'visible' } : sheet)), id))
}

export function calcMessages(before: TabSnapshot, next: TabSnapshot): ToWorker[] | null {
  if (!before.sheets.every((sheet, index) => next.sheets[index]?.id === sheet.id)) return null
  const out: ToWorker[] = []
  next.sheets.forEach((sheet, index) => {
    const old = before.sheets[index]
    if (!old) out.push({ t: 'addSheet', name: sheet.name })
    else if (old.name !== sheet.name) out.push({ t: 'renameSheet', sheet: index, name: sheet.name })
  })
  next.sheets.forEach((sheet, index) => {
    const data = next.data.get(sheet.id)
    if (!data || before.data.get(sheet.id) === data) return
    const cells: Input[] = []
    for (const [key, cell] of data.cells) {
      const input = toInput(key, cell)
      if (input) cells.push(input)
    }
    out.push({ t: 'reset', sheet: index, cells })
  })
  return out
}
