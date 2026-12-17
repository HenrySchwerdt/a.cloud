import type { Geometry, Shape } from '@/types/api'
import { slideOf, shapeOf, type SlidesModel } from '../model'
import { addSlide, applyLayout, deleteSlide, duplicateSlide, moveSlide, setBackground, setNotes, toggleHidden } from '../ops/slideOps'
import { alignShapes, bulletShapes, cloneShapes, deleteShapes, insertShape, reorder, setFill, setGeometry, setOutline, setText, shapesHave, styleShapes } from '../ops/shapeOps'
import { buildImage, buildShape, type ShapeTool } from '../ops/newShapes'
import type { TextBody } from '@/types/api'
import type { SlidesStore } from './SlidesStore'

export function commitEditing(store: SlidesStore): void {
  store.getState().editor?.commit()
}

export function currentSlide(store: SlidesStore) {
  const { model, currentId } = store.getState()
  return slideOf(model, currentId)
}

export function selectSlide(store: SlidesStore, id: string): void {
  commitEditing(store)
  store.set({ currentId: id, selection: [], editing: null, editor: null, cell: null })
}

export function selectShapes(store: SlidesStore, ids: readonly string[]): void {
  if (store.getState().editing && !ids.includes(store.getState().editing ?? '')) commitEditing(store)
  store.set({ selection: ids, editing: ids.includes(store.getState().editing ?? '') ? store.getState().editing : null })
}

export function startEditing(store: SlidesStore, id: string): void {
  const shape = shapeOf(currentSlide(store), id)
  const cell = store.getState().cell
  if (!store.getState().writable || (shape?.kind !== 'text' && !(shape?.kind === 'table' && cell))) return
  store.set({ selection: [id], editing: id })
}

export function stopEditing(store: SlidesStore): void {
  store.set({ editing: null, editor: null, fresh: null })
}

export function commitText(store: SlidesStore, id: string, body: TextBody): void {
  const { model, currentId } = store.getState()
  store.edit(setText(model, currentId, id, body))
}

export function insertSlideAfter(store: SlidesStore, layoutId: string | null): void {
  commitEditing(store)
  const { model, currentId } = store.getState()
  const layout = layoutId ?? slideOf(model, currentId)?.layoutId ?? model.layouts[0]?.id ?? ''
  const added = addSlide(model, currentId, layout)
  store.edit(added.model, { currentId: added.id, selection: [], editing: null })
}

export function duplicateCurrent(store: SlidesStore, id?: string): void {
  commitEditing(store)
  const { model, currentId } = store.getState()
  const copy = duplicateSlide(model, id ?? currentId)
  store.edit(copy.model, { currentId: copy.id, selection: [], editing: null })
}

export function deleteCurrent(store: SlidesStore, id?: string): void {
  commitEditing(store)
  const { model, currentId } = store.getState()
  const target = id ?? currentId
  const result = deleteSlide(model, target)
  store.edit(result.model, { currentId: target === currentId ? result.id : currentId, selection: [], editing: null })
}

export function moveCurrent(store: SlidesStore, id: string, to: number): void {
  store.edit(moveSlide(store.getState().model, id, to))
}

export function changeLayout(store: SlidesStore, layoutId: string): void {
  commitEditing(store)
  const { model, currentId } = store.getState()
  store.edit(applyLayout(model, currentId, layoutId), { selection: [], editing: null })
}

export function changeBackground(store: SlidesStore, color: string | null): void {
  const { model, currentId } = store.getState()
  store.edit(setBackground(model, currentId, color))
}

export function changeNotes(store: SlidesStore, text: string): void {
  const { model, currentId } = store.getState()
  store.edit(setNotes(model, currentId, text))
}

export function hideCurrent(store: SlidesStore): void {
  const { model, currentId } = store.getState()
  store.edit(toggleHidden(model, currentId))
}

export function addShapeOf(store: SlidesStore, tool: ShapeTool, label: string): void {
  commitEditing(store)
  const { model, currentId } = store.getState()
  const slide = slideOf(model, currentId)
  if (!slide) return
  const shape = buildShape(model, slide, tool, label)
  store.edit(insertShape(model, currentId, shape), { selection: [shape.id], editing: tool === 'textBox' ? shape.id : null, fresh: tool === 'textBox' ? shape.id : null })
}

export function addImageOf(store: SlidesStore, src: string, alt: string, width: number, height: number): void {
  commitEditing(store)
  const { model, currentId } = store.getState()
  const slide = slideOf(model, currentId)
  if (!slide) return
  const shape = buildImage(model, slide, src, alt, width, height)
  store.edit(insertShape(model, currentId, shape), { selection: [shape.id], editing: null })
}

export function deleteSelection(store: SlidesStore): void {
  const { model, currentId, selection, editing } = store.getState()
  if (editing || selection.length === 0) return
  store.edit(deleteShapes(model, currentId, selection), { selection: [] })
}

export function selectedShapes(model: SlidesModel, slideId: string, selection: readonly string[]): Shape[] {
  const slide = slideOf(model, slideId)
  return selection.flatMap((id) => { const shape = shapeOf(slide, id); return shape ? [shape] : [] })
}

export function duplicateSelection(store: SlidesStore): void {
  const { model, currentId, selection } = store.getState()
  const shapes = selectedShapes(model, currentId, selection)
  if (shapes.length === 0) return
  const copy = cloneShapes(model, currentId, shapes, 254000)
  store.edit(copy.model, { selection: copy.ids })
}

export function copySelection(store: SlidesStore): void {
  const { model, currentId, selection } = store.getState()
  store.set({ clipboard: structuredClone(selectedShapes(model, currentId, selection)) })
}

export function pasteClipboard(store: SlidesStore): void {
  const { model, currentId, clipboard } = store.getState()
  if (clipboard.length === 0) return
  const copy = cloneShapes(model, currentId, clipboard, 254000)
  store.edit(copy.model, { selection: copy.ids })
}

export function cutSelection(store: SlidesStore): void {
  copySelection(store)
  deleteSelection(store)
}

export function nudge(store: SlidesStore, dx: number, dy: number): void {
  const { model, currentId, selection } = store.getState()
  let next = model
  for (const shape of selectedShapes(model, currentId, selection)) {
    const box = shape.kind === 'line' ? null : shape.geometry
    if (shape.kind === 'line') next = nudgeLine(next, currentId, shape, dx, dy)
    else if (box) next = setGeometry(next, currentId, shape.id, { ...box, x: box.x + dx, y: box.y + dy })
  }
  store.edit(next)
}

function nudgeLine(model: SlidesModel, slideId: string, shape: Extract<Shape, { kind: 'line' }>, dx: number, dy: number): SlidesModel {
  const x = Math.min(shape.start.x, shape.end.x) + dx
  const y = Math.min(shape.start.y, shape.end.y) + dy
  const geometry: Geometry = { x, y, cx: Math.abs(shape.end.x - shape.start.x), cy: Math.abs(shape.end.y - shape.start.y) }
  return setGeometry(model, slideId, shape.id, geometry)
}

export function stack(store: SlidesStore, direction: 'front' | 'back' | 'forward' | 'backward'): void {
  const { model, currentId, selection } = store.getState()
  store.edit(reorder(model, currentId, selection, direction))
}

export function selectAll(store: SlidesStore): void {
  const slide = currentSlide(store)
  if (slide) store.set({ selection: slide.shapes.map((shape) => shape.id) })
}

export function formatStyle(store: SlidesStore, key: 'bold' | 'italic' | 'underline'): void {
  const state = store.getState()
  if (state.editor) return state.editor.command(key)
  const on = shapesHave(state.model, state.currentId, state.selection, key)
  store.edit(styleShapes(state.model, state.currentId, state.selection, { [key]: !on }))
}

export function formatColor(store: SlidesStore, color: string | null): void {
  const state = store.getState()
  if (state.editor) return state.editor.command('foreColor', color ?? '#000000')
  store.edit(styleShapes(state.model, state.currentId, state.selection, { color: color ?? undefined }))
}

export function formatFont(store: SlidesStore, family: string): void {
  const state = store.getState()
  if (state.editor) return state.editor.command('fontName', family)
  store.edit(styleShapes(state.model, state.currentId, state.selection, { fontFamily: family }))
}

export function formatLink(store: SlidesStore, href: string): void {
  const state = store.getState()
  if (state.editor) return state.editor.command('createLink', href)
  store.edit(styleShapes(state.model, state.currentId, state.selection, { href }))
}

export function formatSize(store: SlidesStore, size: number): void {
  const state = store.getState()
  if (state.editor) return state.editor.setSize(size)
  store.edit(styleShapes(state.model, state.currentId, state.selection, { size }))
}

export function formatAlign(store: SlidesStore, align: string): void {
  const state = store.getState()
  if (state.editor) return state.editor.setAlign(align)
  store.edit(alignShapes(state.model, state.currentId, state.selection, align))
}

export function formatBullets(store: SlidesStore): void {
  const state = store.getState()
  if (state.editor) return state.editor.toggleBullets()
  store.edit(bulletShapes(state.model, state.currentId, state.selection))
}

export function formatFill(store: SlidesStore, color: string | null): void {
  const { model, currentId, selection } = store.getState()
  store.edit(setFill(model, currentId, selection, color))
}

export function formatOutline(store: SlidesStore, color: string | null): void {
  const { model, currentId, selection } = store.getState()
  store.edit(setOutline(model, currentId, selection, color))
}
