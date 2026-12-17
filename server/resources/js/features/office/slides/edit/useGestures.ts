import { useRef, useState, type PointerEvent } from 'react'
import type { Geometry, Shape } from '@/types/api'
import { boxOf } from '../geometry'
import { layoutOf, rectOf, shapeOf, slideOf, type Rect } from '../model'
import { commitEditing, selectedShapes, selectShapes, startEditing } from '../engine/actions'
import type { SlidesStore } from '../engine/SlidesStore'
import { setGeometry } from '../ops/shapeOps'
import { rotateShapes, scaleShapes } from './groupTransform'
import { angleOf, lines, resize, snapMove, union, type Handle } from './gestures'

type Active =
  | { kind: 'move'; x: number; y: number; origin: Map<string, Rect>; moved: boolean }
  | { kind: 'resize'; handle: Handle; x: number; y: number; id: string; origin: Rect; geometry: Geometry | null }
  | { kind: 'rotate'; id: string; center: { x: number; y: number } }
  | { kind: 'groupResize'; handle: Handle; x: number; y: number; origin: Rect; shapes: Shape[] }
  | { kind: 'groupRotate'; center: { x: number; y: number }; start: number; shapes: Shape[] }

const THRESHOLD_PX = 6

export function useGestures(store: SlidesStore, unit: number, stage: React.RefObject<HTMLDivElement | null>) {
  const active = useRef<Active | null>(null)
  const [guides, setGuides] = useState<{ x: number | null; y: number | null }>({ x: null, y: null })

  const rectsOf = (ids: readonly string[]) => {
    const { model, currentId } = store.getState()
    const slide = slideOf(model, currentId)
    const layout = layoutOf(model, slide?.layoutId ?? '')
    const map = new Map<string, Rect>()
    for (const id of ids) {
      const shape = shapeOf(slide, id)
      const box = shape ? boxOf(shape, layout) : null
      if (box) map.set(id, box)
    }
    return map
  }

  const pointToSlide = (event: PointerEvent) => {
    const bounds = stage.current?.getBoundingClientRect()
    return { x: (event.clientX - (bounds?.left ?? 0)) / unit, y: (event.clientY - (bounds?.top ?? 0)) / unit }
  }

  const beginMove = (event: PointerEvent, shape: Shape) => {
    const state = store.getState()
    const keep = state.selection.includes(shape.id)
    const ids = event.shiftKey ? (keep ? state.selection.filter((id) => id !== shape.id) : [...state.selection, shape.id]) : keep ? state.selection : [shape.id]
    if (state.editing === shape.id) return
    selectShapes(store, ids)
    if (!state.writable || !ids.includes(shape.id) || shape.kind === 'opaque') return
    store.beginGesture()
    active.current = { kind: 'move', x: event.clientX, y: event.clientY, origin: rectsOf(ids), moved: false }
    stage.current?.setPointerCapture(event.pointerId)
  }

  const beginResize = (event: PointerEvent, handle: Handle, id: string) => {
    const origin = rectsOf([id]).get(id)
    const shape = shapeOf(slideOf(store.getState().model, store.getState().currentId), id)
    if (!origin || !shape) return
    store.beginGesture()
    active.current = { kind: 'resize', handle, x: event.clientX, y: event.clientY, id, origin, geometry: shape.geometry }
    stage.current?.setPointerCapture(event.pointerId)
    event.stopPropagation()
  }

  const beginRotate = (event: PointerEvent, id: string) => {
    const origin = rectsOf([id]).get(id)
    if (!origin) return
    store.beginGesture()
    active.current = { kind: 'rotate', id, center: { x: origin.x + origin.cx / 2, y: origin.y + origin.cy / 2 } }
    stage.current?.setPointerCapture(event.pointerId)
    event.stopPropagation()
  }

  const groupOf = () => {
    const { model, currentId, selection } = store.getState()
    const shapes = structuredClone(selectedShapes(model, currentId, selection))
    return { shapes, box: union([...rectsOf(selection).values()]) }
  }

  const beginGroupResize = (event: PointerEvent, handle: Handle) => {
    const { shapes, box } = groupOf()
    if (!box) return
    store.beginGesture()
    active.current = { kind: 'groupResize', handle, x: event.clientX, y: event.clientY, origin: box, shapes }
    stage.current?.setPointerCapture(event.pointerId)
    event.stopPropagation()
  }

  const beginGroupRotate = (event: PointerEvent) => {
    const { shapes, box } = groupOf()
    if (!box) return
    const center = { x: box.x + box.cx / 2, y: box.y + box.cy / 2 }
    store.beginGesture()
    active.current = { kind: 'groupRotate', center, start: angleOf(center, pointToSlide(event), false), shapes }
    stage.current?.setPointerCapture(event.pointerId)
    event.stopPropagation()
  }

  const layoutNow = () => {
    const { model, currentId } = store.getState()
    return layoutOf(model, slideOf(model, currentId)?.layoutId ?? '')
  }

  const applyGroupResize = (current: Extract<Active, { kind: 'groupResize' }>, event: PointerEvent) => {
    const { model, currentId } = store.getState()
    const rect = resize(current.origin, current.handle, (event.clientX - current.x) / unit, (event.clientY - current.y) / unit, event.shiftKey)
    store.edit(scaleShapes(model, currentId, current.shapes, layoutNow(), current.origin, rect))
  }

  const applyGroupRotate = (current: Extract<Active, { kind: 'groupRotate' }>, event: PointerEvent) => {
    const { model, currentId } = store.getState()
    const raw = ((angleOf(current.center, pointToSlide(event), false) - current.start + 540) % 360) - 180
    const delta = event.shiftKey ? Math.round(raw / 15) * 15 : raw
    store.edit(rotateShapes(model, currentId, current.shapes, layoutNow(), current.center, delta))
  }

  const applyMove = (current: Extract<Active, { kind: 'move' }>, event: PointerEvent) => {
    const { model, currentId, selection, grid } = store.getState()
    const dx = (event.clientX - current.x) / unit
    const dy = (event.clientY - current.y) / unit
    if (!current.moved && Math.hypot(event.clientX - current.x, event.clientY - current.y) < 3) return
    current.moved = true
    const box = union([...current.origin.values()])
    if (!box) return
    const others = [...rectsOf(store.getState().model.slides.find((slide) => slide.id === currentId)?.shapes.map((shape) => shape.id).filter((id) => !selection.includes(id)) ?? []).values()]
    const snapped = snapMove(box, dx, dy, lines(others, model.size), THRESHOLD_PX / unit, grid && !event.altKey)
    setGuides(snapped.shown)
    const shiftX = snapped.rect.x - box.x
    const shiftY = snapped.rect.y - box.y
    let next = model
    for (const [id, origin] of current.origin) next = setGeometry(next, currentId, id, { ...(shapeOf(slideOf(model, currentId), id)?.geometry ?? { x: 0, y: 0, cx: 0, cy: 0 }), x: origin.x + shiftX, y: origin.y + shiftY, cx: origin.cx, cy: origin.cy })
    store.edit(next)
  }

  const applyResize = (current: Extract<Active, { kind: 'resize' }>, event: PointerEvent) => {
    const { model, currentId } = store.getState()
    const shape = shapeOf(slideOf(model, currentId), current.id)
    const rect = resize(current.origin, current.handle, (event.clientX - current.x) / unit, (event.clientY - current.y) / unit, shape?.kind === 'image' || event.shiftKey)
    store.edit(setGeometry(model, currentId, current.id, { ...(current.geometry ?? {}), ...rect }))
  }

  const applyRotate = (current: Extract<Active, { kind: 'rotate' }>, event: PointerEvent) => {
    const { model, currentId } = store.getState()
    const shape = shapeOf(slideOf(model, currentId), current.id)
    if (!shape || shape.kind === 'line') return
    const rotation = angleOf(current.center, pointToSlide(event), event.shiftKey)
    const box = rectsOf([current.id]).get(current.id)
    if (box) store.edit(setGeometry(model, currentId, current.id, { ...(shape.geometry ?? rectOfBox(box)), rotation: rotation === 0 ? undefined : rotation }))
  }

  const move = (event: PointerEvent) => {
    const current = active.current
    if (!current) return
    if (current.kind === 'move') applyMove(current, event)
    else if (current.kind === 'resize') applyResize(current, event)
    else if (current.kind === 'groupResize') applyGroupResize(current, event)
    else if (current.kind === 'groupRotate') applyGroupRotate(current, event)
    else applyRotate(current, event)
  }

  const end = () => {
    if (!active.current) return
    active.current = null
    setGuides({ x: null, y: null })
    store.endGesture()
  }

  const background = (event: PointerEvent) => {
    commitEditing(store)
    if (!event.shiftKey) selectShapes(store, [])
  }

  return { guides, beginMove, beginResize, beginRotate, beginGroupResize, beginGroupRotate, move, end, background, edit: (id: string) => startEditing(store, id) }
}

function rectOfBox(box: Rect): Geometry {
  return { ...rectOf({ ...box }) }
}
