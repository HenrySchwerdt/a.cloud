import type { SlidesChange, SlidesModel } from '../model'
import { remapIds } from './remap'
import { initialState, type SlidesState } from './state'

const HISTORY = 100

type Options = { writable: boolean; onChange: (change: SlidesChange) => void }

export class SlidesStore {
  private state: SlidesState
  private undoStack: SlidesModel[] = []
  private redoStack: SlidesModel[] = []
  private gesture: SlidesModel | null = null
  private readonly listeners = new Set<() => void>()

  constructor(model: SlidesModel, private readonly options: Options) {
    this.state = initialState(model, options.writable)
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  getState = (): SlidesState => this.state

  set(patch: Partial<SlidesState>): void {
    this.state = { ...this.state, ...patch }
    this.listeners.forEach((listener) => listener())
  }

  private flags(): Pick<SlidesState, 'canUndo' | 'canRedo'> {
    return { canUndo: this.undoStack.length > 0, canRedo: this.redoStack.length > 0 }
  }

  private emit(): void {
    this.options.onChange({ build: () => this.state.model })
  }

  edit(next: SlidesModel, patch: Partial<SlidesState> = {}): void {
    if (!this.state.writable || next === this.state.model) return
    if (this.gesture === null) {
      this.undoStack = [...this.undoStack.slice(-(HISTORY - 1)), this.state.model]
      this.redoStack = []
    }
    this.set({ ...patch, model: next, ...this.flags() })
    if (this.gesture === null) this.emit()
  }

  beginGesture(): void {
    if (this.state.writable) this.gesture = this.state.model
  }

  endGesture(): void {
    const before = this.gesture
    this.gesture = null
    if (before === null || before === this.state.model) return
    this.undoStack = [...this.undoStack.slice(-(HISTORY - 1)), before]
    this.redoStack = []
    this.set(this.flags())
    this.emit()
  }

  private restore(model: SlidesModel): Partial<SlidesState> {
    const known = model.slides.some((slide) => slide.id === this.state.currentId)
    return { model, currentId: known ? this.state.currentId : (model.slides[0]?.id ?? ''), selection: [], editing: null, editor: null }
  }

  undo(): void {
    const previous = this.undoStack.pop()
    if (!previous) return
    this.redoStack.push(this.state.model)
    this.set({ ...this.restore(previous), ...this.flags() })
    this.emit()
  }

  redo(): void {
    const next = this.redoStack.pop()
    if (!next) return
    this.undoStack.push(this.state.model)
    this.set({ ...this.restore(next), ...this.flags() })
    this.emit()
  }

  remap(ids: Record<string, string>): void {
    if (Object.keys(ids).length === 0) return
    this.undoStack = this.undoStack.map((entry) => remapIds(entry, ids))
    this.redoStack = this.redoStack.map((entry) => remapIds(entry, ids))
    const mapped = (id: string) => ids[id] ?? id
    this.set({ model: remapIds(this.state.model, ids), currentId: mapped(this.state.currentId), selection: this.state.selection.map(mapped) })
  }
}
