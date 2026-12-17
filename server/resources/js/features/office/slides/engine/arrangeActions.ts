import { layoutOf, slideOf } from '../model'
import { alignBoxes, distributeShapes, setDash, setOutlineWidth, toggleShadow, type AlignMode, type DistributeAxis } from '../ops/arrangeOps'
import type { SlidesStore } from './SlidesStore'

function context(store: SlidesStore) {
  const { model, currentId, selection } = store.getState()
  return { model, currentId, selection, layout: layoutOf(model, slideOf(model, currentId)?.layoutId ?? '') }
}

export function alignSelection(store: SlidesStore, mode: AlignMode): void {
  const { model, currentId, selection, layout } = context(store)
  store.edit(alignBoxes(model, currentId, selection, layout, mode))
}

export function distributeSelection(store: SlidesStore, axis: DistributeAxis): void {
  const { model, currentId, selection, layout } = context(store)
  store.edit(distributeShapes(model, currentId, selection, layout, axis))
}

export function outlineWidth(store: SlidesStore, width: number): void {
  const { model, currentId, selection } = context(store)
  store.edit(setOutlineWidth(model, currentId, selection, width))
}

export function outlineDash(store: SlidesStore, dash: string | null): void {
  const { model, currentId, selection } = context(store)
  store.edit(setDash(model, currentId, selection, dash))
}

export function shadowSelection(store: SlidesStore): void {
  const { model, currentId, selection } = context(store)
  store.edit(toggleShadow(model, currentId, selection))
}

export function toggleSorter(store: SlidesStore): void {
  store.getState().editor?.commit()
  store.set({ sorter: !store.getState().sorter, selection: [], editing: null, editor: null })
}
