import type { Geometry, Line, Shape, SlideLayout } from '@/types/api'
import { boxOf } from '../geometry'
import { replaceShape, shapeOf, slideOf, type Rect, type SlidesModel } from '../model'
import { setGeometry, setOutline } from './shapeOps'

export type AlignMode = 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom'
export type DistributeAxis = 'horizontal' | 'vertical'

type Placed = { shape: Shape; box: Rect }

function placed(model: SlidesModel, slideId: string, ids: readonly string[], layout: SlideLayout | undefined): Placed[] {
  const slide = slideOf(model, slideId)
  return ids.flatMap((id) => {
    const shape = shapeOf(slide, id)
    const box = shape ? boxOf(shape, layout) : null
    return shape && box ? [{ shape, box }] : []
  })
}

function move(model: SlidesModel, slideId: string, item: Placed, x: number, y: number): SlidesModel {
  const geometry: Geometry = { ...(item.shape.geometry ?? { x: 0, y: 0, cx: item.box.cx, cy: item.box.cy }), x: Math.round(x), y: Math.round(y), cx: item.box.cx, cy: item.box.cy }
  return setGeometry(model, slideId, item.shape.id, geometry)
}

export function alignBoxes(model: SlidesModel, slideId: string, ids: readonly string[], layout: SlideLayout | undefined, mode: AlignMode): SlidesModel {
  const items = placed(model, slideId, ids, layout)
  if (items.length === 0) return model
  const target: Rect = items.length === 1 ? { x: 0, y: 0, cx: model.size.cx, cy: model.size.cy } : {
    x: Math.min(...items.map((item) => item.box.x)),
    y: Math.min(...items.map((item) => item.box.y)),
    cx: Math.max(...items.map((item) => item.box.x + item.box.cx)) - Math.min(...items.map((item) => item.box.x)),
    cy: Math.max(...items.map((item) => item.box.y + item.box.cy)) - Math.min(...items.map((item) => item.box.y)),
  }
  return items.reduce((next, item) => {
    const { box } = item
    const x = mode === 'left' ? target.x : mode === 'center' ? target.x + (target.cx - box.cx) / 2 : mode === 'right' ? target.x + target.cx - box.cx : box.x
    const y = mode === 'top' ? target.y : mode === 'middle' ? target.y + (target.cy - box.cy) / 2 : mode === 'bottom' ? target.y + target.cy - box.cy : box.y
    return move(next, slideId, item, x, y)
  }, model)
}

export function distributeShapes(model: SlidesModel, slideId: string, ids: readonly string[], layout: SlideLayout | undefined, axis: DistributeAxis): SlidesModel {
  const items = placed(model, slideId, ids, layout)
  if (items.length < 3) return model
  const horizontal = axis === 'horizontal'
  const start = (item: Placed) => (horizontal ? item.box.x : item.box.y)
  const size = (item: Placed) => (horizontal ? item.box.cx : item.box.cy)
  const sorted = [...items].sort((a, b) => start(a) - start(b))
  const first = sorted[0]
  const last = sorted[sorted.length - 1]
  if (!first || !last) return model
  const span = start(last) + size(last) - start(first)
  const gap = (span - sorted.reduce((sum, item) => sum + size(item), 0)) / (sorted.length - 1)
  let cursor = start(first)
  return sorted.reduce((next, item) => {
    const at = cursor
    cursor += size(item) + gap
    return horizontal ? move(next, slideId, item, at, item.box.y) : move(next, slideId, item, item.box.x, at)
  }, model)
}

export function setOutlineWidth(model: SlidesModel, slideId: string, ids: readonly string[], width: number): SlidesModel {
  return ids.reduce((next, id) => {
    const shape = shapeOf(slideOf(next, slideId), id)
    const color = shape && 'line' in shape ? (shape.line?.color ?? '#000000') : '#000000'
    return setOutline(next, slideId, [id], color, width)
  }, model)
}

export function setDash(model: SlidesModel, slideId: string, ids: readonly string[], dash: string | null): SlidesModel {
  return ids.reduce((next, id) => replaceShape(next, slideId, id, (shape) => {
    if (shape.kind !== 'text' && shape.kind !== 'line' && shape.kind !== 'image') return shape
    const previous: Line = shape.line ?? { color: '#000000', width: 1 }
    const line: Line = { ...previous, dash: dash ?? undefined }
    return { ...shape, line }
  }), model)
}

export function toggleShadow(model: SlidesModel, slideId: string, ids: readonly string[]): SlidesModel {
  const slide = slideOf(model, slideId)
  const texts = ids.flatMap((id) => { const shape = shapeOf(slide, id); return shape?.kind === 'text' ? [shape] : [] })
  const on = texts.length > 0 && texts.every((shape) => shape.shadow === true)
  return ids.reduce((next, id) => replaceShape(next, slideId, id, (shape) => (shape.kind === 'text' ? { ...shape, shadow: on ? undefined : true } : shape)), model)
}

export function hasShadow(model: SlidesModel, slideId: string, ids: readonly string[]): boolean {
  const slide = slideOf(model, slideId)
  return ids.some((id) => { const shape = shapeOf(slide, id); return shape?.kind === 'text' && shape.shadow === true })
}
