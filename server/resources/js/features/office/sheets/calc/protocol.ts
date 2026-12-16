export type Input = readonly [row: number, col: number, kind: 'n' | 's' | 'b' | 'f', payload: number | string | boolean]
export type Computed = readonly [row: number, col: number, kind: 'n' | 's' | 'b' | 'e', payload: number | string | boolean]
export type Window = { top: number; bottom: number; left: number; right: number }

export type ToWorker =
  | { t: 'load'; locale: 'de' | 'en'; sheets: readonly { name: string; cells: readonly Input[] }[] }
  | { t: 'set'; sheet: number; cells: readonly Input[]; clear: readonly (readonly [number, number])[] }
  | { t: 'reset'; sheet: number; cells: readonly Input[] }
  | { t: 'window'; sheet: number; window: Window }
  | { t: 'structure'; sheet: number; op: 'insertRows' | 'deleteRows' | 'insertCols' | 'deleteCols'; at: number; count: number }
  | { t: 'addSheet'; name: string }
  | { t: 'removeSheet'; sheet: number }
  | { t: 'renameSheet'; sheet: number; name: string }

export type FromWorker =
  | { t: 'ready' }
  | { t: 'values'; sheet: number; cells: readonly Computed[] }
  | { t: 'formulas'; sheet: number; cells: readonly (readonly [number, number, string])[] }
  | { t: 'failed'; message: string }
