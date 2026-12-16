import type { Cell, CellStyle } from '@/types/api'
import { createCalcClient, type CalcClient, type WorkerFactory } from '../calc/client'
import type { Computed, Input } from '../calc/protocol'
import { emptyChange, sheetChange, type SheetsChange, type SheetsModel } from '../model'
import { keyCol, keyRow } from './addr'
import { loadSheet, setCells, wireKey, type SheetData } from './sheetData'
import { single, type Selection } from './selection'
import type { CellEdit, EditState, HistoryEntry, SheetsState, Value } from './state'
import type { Locale } from './formula'
import { valueOf, isEmptyValue } from './values'
import { fromComputed, sameValue, withValue } from './computedValues'
import { styleKey } from './styles'
import { diffSheet, isEmptyPatch } from './diff'

export type StoreOptions = { locale: Locale; writable: boolean; onChange: (change: SheetsChange) => void; spawn: WorkerFactory | null }
type Listener = () => void

function toInput(key: number, cell: Cell): Input | null {
  const row = keyRow(key)
  const col = keyCol(key)
  if (cell.f !== undefined) return [row, col, 'f', cell.f]
  if (typeof cell.v === 'number') return [row, col, 'n', cell.v]
  if (typeof cell.v === 'boolean') return [row, col, 'b', cell.v]
  if (typeof cell.v === 'string' && cell.v !== '') return [row, col, 's', cell.v]
  return null
}

export class SheetStore {
  state: SheetsState
  private listeners = new Set<Listener>()
  private paintListeners = new Set<Listener>()
  private calc: CalcClient | null = null
  editorElement: HTMLElement | null = null
  tabStart: { row: number; col: number } | null = null
  private styleIds = new Map<string, number>()
  private unsentStyles: CellStyle[] = []
  private undoStack: HistoryEntry[] = []
  private redoStack: HistoryEntry[] = []

  constructor(model: SheetsModel, private options: StoreOptions) {
    const data = new Map(model.sheets.map((sheet) => [sheet.id, loadSheet(sheet)]))
    const first = model.sheets.find((sheet) => sheet.id === model.activeSheet && sheet.state === 'visible') ?? model.sheets.find((sheet) => sheet.state === 'visible') ?? model.sheets[0]
    this.state = {
      locale: options.locale, styles: model.styles,
      sheets: model.sheets.map((sheet) => ({ id: sheet.id, name: sheet.name, state: sheet.state, ...(sheet.tabColor ? { tabColor: sheet.tabColor } : {}) })),
      data, computed: new Map(), activeId: first?.id ?? '', selection: single({ row: 0, col: 0 }), scroll: { x: 0, y: 0 }, viewport: { width: 800, height: 600 },
      edit: null, marching: null, zoom: 1, fillPreview: null, ready: false, writable: options.writable, canUndo: false, canRedo: false,
    }
    model.styles.forEach((style, index) => { if (!this.styleIds.has(styleKey(style))) this.styleIds.set(styleKey(style), index) })
    if (options.spawn) this.startCalc(options.spawn, model)
  }

  internStyle(style: CellStyle): number {
    const key = styleKey(style)
    const known = this.styleIds.get(key)
    if (known !== undefined) return known
    const index = this.state.styles.length
    this.styleIds.set(key, index)
    this.unsentStyles.push(style)
    this.state = { ...this.state, styles: [...this.state.styles, style] }
    return index
  }

  private takeStyles(): CellStyle[] {
    const out = this.unsentStyles
    this.unsentStyles = []
    return out
  }

  subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  subscribePaint = (listener: Listener): (() => void) => {
    this.paintListeners.add(listener)
    return () => this.paintListeners.delete(listener)
  }

  getState = (): SheetsState => this.state

  set(patch: Partial<SheetsState>, paintOnly = false) {
    this.state = { ...this.state, ...patch }
    if (!paintOnly) this.listeners.forEach((listener) => listener())
    this.paintListeners.forEach((listener) => listener())
  }

  registerEditor(element: HTMLElement | null) {
    this.editorElement = element
  }

  focusGrid() {
    this.editorElement?.getElementsByTagName('textarea')[0]?.focus({ preventScroll: true })
  }

  close() {
    this.calc?.close()
  }

  sheetIndex(id: string): number {
    return this.state.sheets.findIndex((sheet) => sheet.id === id)
  }

  sheet(): SheetData {
    const data = this.state.data.get(this.state.activeId)
    if (!data) throw new Error('no sheet')
    return data
  }

  cellAt(row: number, col: number, sheetId = this.state.activeId): Cell | undefined {
    return this.state.data.get(sheetId)?.cells.get(row * 16384 + col)
  }

  valueAt(row: number, col: number, sheetId = this.state.activeId): Value | null {
    const cell = this.cellAt(row, col, sheetId)
    return valueOf(cell, this.state.computed.get(sheetId)?.get(row * 16384 + col))
  }

  hasData = (row: number, col: number): boolean => !isEmptyValue(this.valueAt(row, col))

  private startCalc(spawn: WorkerFactory, model: SheetsModel) {
    this.calc = createCalcClient(spawn, {
      values: (sheet, cells) => this.receive(sheet, cells),
      formulas: () => undefined,
      ready: () => this.set({ ready: true }),
      failed: () => this.set({ ready: false }),
    })
    const sheets = model.sheets.map((sheet) => {
      const data = this.state.data.get(sheet.id)
      const cells: Input[] = []
      for (const [key, cell] of data?.cells ?? []) {
        const input = toInput(key, cell)
        if (input) cells.push(input)
      }
      return { name: sheet.name, cells }
    })
    this.calc.send({ t: 'load', sheets })
  }

  private receive(sheetIndex: number, cells: readonly Computed[]) {
    const sheetId = this.state.sheets[sheetIndex]?.id
    const data = sheetId ? this.state.data.get(sheetId) : undefined
    if (!sheetId || !data) return
    const computed = new Map(this.state.computed.get(sheetId) ?? [])
    const patch = new Map<number, Cell | null>()
    for (const entry of cells) {
      const key = entry[0] * 16384 + entry[1]
      const value = fromComputed(entry)
      computed.set(key, value)
      const cell = data.cells.get(key)
      if (cell && cell.f !== undefined && !sameValue(cell, value)) patch.set(key, withValue(cell, value))
    }
    const nextData = patch.size ? setCells(data, patch) : data
    this.set({ computed: new Map(this.state.computed).set(sheetId, computed), data: patch.size ? new Map(this.state.data).set(sheetId, nextData) : this.state.data }, !patch.size)
    if (patch.size) this.emit(sheetId, nextData, patch)
  }

  private emit(sheetId: string, data: SheetData, changes: ReadonlyMap<number, Cell | null>) {
    const wire: Record<string, Cell | null> = {}
    for (const [key, cell] of changes) wire[wireKey(data, keyRow(key), keyCol(key))] = cell
    this.options.onChange({ ...sheetChange(sheetId, wire), styles: this.takeStyles() })
  }

  commit(changes: ReadonlyMap<number, Cell | null>, record = true, sheetId = this.state.activeId): boolean {
    const data = this.state.data.get(sheetId)
    if (!data || !this.state.writable) return false
    const edits = new Map<number, CellEdit>()
    for (const [key, after] of changes) {
      const before = data.cells.get(key) ?? null
      if (JSON.stringify(before) === JSON.stringify(after)) continue
      edits.set(key, { before, after })
    }
    if (!edits.size) return false
    this.apply(sheetId, new Map([...edits].map(([key, edit]) => [key, edit.after])))
    if (record) {
      this.undoStack.push({ kind: 'cells', sheetId, cells: edits, selection: this.state.selection })
      this.redoStack = []
      this.set({ canUndo: true, canRedo: false })
    }
    return true
  }

  private apply(sheetId: string, changes: ReadonlyMap<number, Cell | null>) {
    const data = this.state.data.get(sheetId)
    if (!data) return
    const next = setCells(data, changes)
    const computed = new Map(this.state.computed.get(sheetId) ?? [])
    const inputs: Input[] = []
    const clear: (readonly [number, number])[] = []
    for (const [key, cell] of changes) {
      computed.delete(key)
      const input = cell ? toInput(key, cell) : null
      if (input) inputs.push(input)
      else clear.push([keyRow(key), keyCol(key)])
    }
    this.set({ data: new Map(this.state.data).set(sheetId, next), computed: new Map(this.state.computed).set(sheetId, computed) })
    this.calc?.send({ t: 'set', sheet: this.sheetIndex(sheetId), cells: inputs, clear })
    this.emit(sheetId, next, changes)
  }

  undo() {
    const entry = this.undoStack.pop()
    if (!entry) return
    if (entry.kind === 'cells') {
      this.apply(entry.sheetId, new Map([...entry.cells].map(([key, edit]) => [key, edit.before])))
      this.set({ activeId: entry.sheetId, selection: entry.selection })
    } else {
      this.swapSheets(entry.before)
      this.set({ selection: entry.selection })
    }
    this.redoStack.push(entry)
    this.set({ canUndo: this.undoStack.length > 0, canRedo: true })
  }

  redo() {
    const entry = this.redoStack.pop()
    if (!entry) return
    if (entry.kind === 'cells') this.apply(entry.sheetId, new Map([...entry.cells].map(([key, edit]) => [key, edit.after])))
    else this.swapSheets(entry.after)
    this.undoStack.push(entry)
    this.set({ canUndo: true, canRedo: this.redoStack.length > 0 })
  }

  replaceSheets(next: ReadonlyMap<string, SheetData>, record = true) {
    if (!this.state.writable) return
    const before = new Map(this.state.data)
    this.swapSheets(next)
    if (!record) return
    this.undoStack.push({ kind: 'sheets', before, after: new Map(this.state.data), selection: this.state.selection })
    this.redoStack = []
    this.set({ canUndo: true, canRedo: false })
  }

  private swapSheets(next: ReadonlyMap<string, SheetData>) {
    const patches: SheetsChange['sheets'] = []
    const computed = new Map(this.state.computed)
    const merged = new Map(this.state.data)
    for (const [id, data] of next) {
      const old = this.state.data.get(id)
      if (!old || old === data) continue
      const patch = diffSheet(old, data)
      merged.set(id, data)
      if (isEmptyPatch(patch)) continue
      patches.push(patch)
      computed.delete(id)
      const inputs: Input[] = []
      for (const [key, cell] of data.cells) {
        const input = toInput(key, cell)
        if (input) inputs.push(input)
      }
      this.calc?.send({ t: 'reset', sheet: this.sheetIndex(id), cells: inputs })
    }
    this.set({ data: merged, computed })
    if (patches.length) this.options.onChange({ ...emptyChange(), sheets: patches, styles: this.takeStyles() })
  }

  activate(id: string) {
    if (id === this.state.activeId || !this.state.data.has(id)) return
    this.set({ activeId: id, selection: single({ row: 0, col: 0 }), edit: null, marching: null, scroll: { x: 0, y: 0 } })
  }

  emitPatch(change: SheetsChange) {
    this.options.onChange({ ...change, styles: this.takeStyles() })
  }

  updateData(next: SheetData, paintOnly = true) {
    this.set({ data: new Map(this.state.data).set(this.state.activeId, next) }, paintOnly)
  }

  setSelection(selection: Selection) {
    this.tabStart = null
    this.set({ selection })
  }

  setEdit(edit: EditState | null) {
    this.set({ edit })
  }

  setScroll(x: number, y: number) {
    this.set({ scroll: { x, y } }, true)
  }

  setViewport(width: number, height: number) {
    this.set({ viewport: { width, height } }, true)
  }

  announceWindow(top: number, bottom: number, left: number, right: number) {
    this.calc?.send({ t: 'window', sheet: this.sheetIndex(this.state.activeId), window: { top, bottom, left, right } })
  }
}
