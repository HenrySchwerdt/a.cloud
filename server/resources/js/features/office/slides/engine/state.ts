import type { Shape } from '@/types/api'
import type { SlidesModel } from '../model'

export type TextEditorApi = {
  command: (name: string, value?: string) => void
  setAlign: (align: string) => void
  toggleBullets: () => void
  setSize: (points: number) => void
  state: (name: string) => boolean
  size: () => number | null
  focus: () => void
  commit: () => void
}

export type SlidesState = {
  model: SlidesModel
  currentId: string
  selection: readonly string[]
  editing: string | null
  editor: TextEditorApi | null
  present: boolean
  presentIndex: number
  writable: boolean
  canUndo: boolean
  canRedo: boolean
  clipboard: readonly Shape[]
  grid: boolean
  tick: number
  fresh: string | null
  cell: CellRef | null
  sorter: boolean
}

export type CellRef = { row: number; col: number }

export function initialState(model: SlidesModel, writable: boolean): SlidesState {
  return { model, currentId: model.slides[0]?.id ?? '', selection: [], editing: null, editor: null, present: false, presentIndex: 0, writable, canUndo: false, canRedo: false, clipboard: [], grid: true, tick: 0, fresh: null, cell: null, sorter: false }
}
