import type { Computed, Input, Window } from './protocol'

export type IronModel = {
  setUserInput(sheet: number, row: number, column: number, input: string): void
  getCellType(sheet: number, row: number, column: number): number
  getFormattedCellValue(sheet: number, row: number, column: number): string
  getCellContent(sheet: number, row: number, column: number): string
  updateRangeStyle(range: { sheet: number; row: number; column: number; width: number; height: number }, path: string, value: string): void
  rangeClearContents(sheet: number, r1: number, c1: number, r2: number, c2: number): void
  pauseEvaluation(): void
  resumeEvaluation(): void
  evaluate(): void
  insertRows(sheet: number, row: number, count: number): void
  deleteRows(sheet: number, row: number, count: number): void
  insertColumns(sheet: number, column: number, count: number): void
  deleteColumns(sheet: number, column: number, count: number): void
  newSheet(): void
  renameSheet(sheet: number, name: string): void
  deleteSheet(sheet: number): void
}

const SCIENTIFIC = '0.00000000000000E+00'
const TYPE_NUMBER = 1
const TYPE_BOOLEAN = 4
const TYPE_ERROR = 16

export function inputText(kind: Input[2], payload: Input[3]): string {
  if (kind === 'f') return `=${payload}`
  if (kind === 's') return `'${payload}`
  return String(payload)
}

export class Calc {
  private formulas: Map<string, [number, number]>[] = []
  private filled: Set<string>[] = []
  private windows: Window[] = []
  private sent: Map<string, string>[] = []

  constructor(private model: IronModel) {}

  begin() {
    this.model.pauseEvaluation()
  }

  end() {
    this.model.resumeEvaluation()
    this.model.evaluate()
  }

  addSheet(name: string) {
    this.model.newSheet()
    const index = this.formulas.length
    this.ensureSheet(index)
    this.model.renameSheet(index, name)
  }

  removeSheet(sheet: number) {
    this.model.deleteSheet(sheet)
    this.formulas.splice(sheet, 1)
    this.filled.splice(sheet, 1)
    this.sent.splice(sheet, 1)
    this.windows.splice(sheet, 1)
  }

  renameSheet(sheet: number, name: string) {
    this.ensureSheet(sheet)
    this.model.renameSheet(sheet, name)
  }

  sheetCount(): number {
    return this.formulas.length
  }

  ensureSheet(index: number) {
    while (this.formulas.length <= index) {
      this.formulas.push(new Map())
      this.filled.push(new Set())
      this.sent.push(new Map())
      this.windows.push({ top: 0, bottom: 60, left: 0, right: 30 })
    }
  }

  apply(sheet: number, cells: readonly Input[]) {
    this.ensureSheet(sheet)
    const formulas = this.formulas[sheet]
    if (!formulas) return
    for (const [row, col, kind, payload] of cells) {
      const key = `${row}:${col}`
      this.filled[sheet]?.add(key)
      if (kind === 'f') {
        formulas.set(key, [row, col])
        this.model.setUserInput(sheet, row + 1, col + 1, inputText(kind, payload))
        this.model.updateRangeStyle({ sheet, row: row + 1, column: col + 1, width: 1, height: 1 }, 'num_fmt', SCIENTIFIC)
      } else {
        formulas.delete(key)
        this.sent[sheet]?.delete(key)
        this.model.setUserInput(sheet, row + 1, col + 1, inputText(kind, payload))
      }
    }
  }

  clear(sheet: number, cells: readonly (readonly [number, number])[]) {
    for (const [row, col] of cells) {
      this.model.rangeClearContents(sheet, row + 1, col + 1, row + 1, col + 1)
      this.formulas[sheet]?.delete(`${row}:${col}`)
      this.filled[sheet]?.delete(`${row}:${col}`)
      this.sent[sheet]?.delete(`${row}:${col}`)
    }
  }

  reset(sheet: number, cells: readonly Input[]) {
    this.ensureSheet(sheet)
    const filled = this.filled[sheet] ?? new Set<string>()
    for (const key of filled) {
      const [row = 0, col = 0] = key.split(':').map(Number)
      this.model.rangeClearContents(sheet, row + 1, col + 1, row + 1, col + 1)
    }
    this.filled[sheet] = new Set()
    this.formulas[sheet] = new Map()
    this.sent[sheet] = new Map()
    this.apply(sheet, cells)
  }

  setWindow(sheet: number, window: Window) {
    this.ensureSheet(sheet)
    this.windows[sheet] = window
  }

  read(sheet: number, row: number, col: number): Computed {
    const type = this.model.getCellType(sheet, row + 1, col + 1)
    const text = this.model.getFormattedCellValue(sheet, row + 1, col + 1)
    if (type === TYPE_ERROR) return [row, col, 'e', text]
    if (type === TYPE_BOOLEAN) return [row, col, 'b', text.toUpperCase() === 'TRUE']
    if (type === TYPE_NUMBER) return [row, col, 'n', Number(text)]
    return [row, col, 's', text]
  }

  changes(sheet: number, all = false): Computed[] {
    const formulas = this.formulas[sheet]
    const sent = this.sent[sheet]
    const window = this.windows[sheet]
    if (!formulas || !sent || !window) return []
    const out: Computed[] = []
    for (const [key, [row, col]] of formulas) {
      if (!all && (row < window.top || row > window.bottom || col < window.left || col > window.right)) continue
      const value = this.read(sheet, row, col)
      const signature = `${value[2]}${String(value[3])}`
      if (sent.get(key) === signature) continue
      sent.set(key, signature)
      out.push(value)
    }
    return out
  }

  allSheetChanges(all = false): { sheet: number; cells: Computed[] }[] {
    return this.formulas.map((_, sheet) => ({ sheet, cells: this.changes(sheet, all) })).filter((entry) => entry.cells.length > 0)
  }

  formulaTexts(sheet: number): [number, number, string][] {
    return [...(this.formulas[sheet]?.values() ?? [])].map(([row, col]) => [row, col, this.model.getCellContent(sheet, row + 1, col + 1)])
  }

  rebuildFormulas(sheet: number, texts: readonly (readonly [number, number, string])[]) {
    const next = new Map<string, [number, number]>()
    for (const [row, col, text] of texts) if (text.startsWith('=')) next.set(`${row}:${col}`, [row, col])
    this.formulas[sheet] = next
    this.sent[sheet] = new Map()
  }

  structure(sheet: number, op: 'insertRows' | 'deleteRows' | 'insertCols' | 'deleteCols', at: number, count: number) {
    const before = this.formulaTexts(sheet)
    if (op === 'insertRows') this.model.insertRows(sheet, at + 1, count)
    else if (op === 'deleteRows') this.model.deleteRows(sheet, at + 1, count)
    else if (op === 'insertCols') this.model.insertColumns(sheet, at + 1, count)
    else this.model.deleteColumns(sheet, at + 1, count)
    const shifted = before.map(([row, col]) => this.shiftPosition(op, at, count, row, col)).filter((pos): pos is [number, number] => pos !== null)
    this.formulas[sheet] = new Map(shifted.map(([row, col]) => [`${row}:${col}`, [row, col]]))
    this.sent[sheet] = new Map()
  }

  private shiftPosition(op: string, at: number, count: number, row: number, col: number): [number, number] | null {
    if (op === 'insertRows') return [row >= at ? row + count : row, col]
    if (op === 'insertCols') return [row, col >= at ? col + count : col]
    if (op === 'deleteRows') return row >= at && row < at + count ? null : [row >= at + count ? row - count : row, col]
    return col >= at && col < at + count ? null : [row, col >= at + count ? col - count : col]
  }
}
