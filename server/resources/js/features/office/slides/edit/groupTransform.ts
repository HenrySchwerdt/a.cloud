import type { Geometry, Point, Shape, SlideLayout } from '@/types/api'
import { boxOf } from '../geometry'
import type { Rect, SlidesModel } from '../model'
import { setGeometry, setLineEnds } from '../ops/shapeOps'

function mapPoint(point: Point, from: Rect, to: Rect): Point {
  const sx = from.cx === 0 ? 1 : to.cx / from.cx
  const sy = from.cy === 0 ? 1 : to.cy / from.cy
  return { x: Math.round(to.x + (point.x - from.x) * sx), y: Math.round(to.y + (point.y - from.y) * sy) }
}

export function scaleShapes(model: SlidesModel, slideId: string, originals: readonly Shape[], layout: SlideLayout | undefined, from: Rect, to: Rect): SlidesModel {
  let next = model
  for (const shape of originals) {
    const box = boxOf(shape, layout)
    if (!box) continue
    if (shape.kind === 'line') {
      next = setLineEnds(next, slideId, shape.id, mapPoint(shape.start, from, to), mapPoint(shape.end, from, to))
      continue
    }
    const corner = mapPoint({ x: box.x, y: box.y }, from, to)
    const far = mapPoint({ x: box.x + box.cx, y: box.y + box.cy }, from, to)
    const geometry: Geometry = { ...(shape.geometry ?? { x: 0, y: 0, cx: 0, cy: 0 }), x: corner.x, y: corner.y, cx: Math.max(1, far.x - corner.x), cy: Math.max(1, far.y - corner.y) }
    next = setGeometry(next, slideId, shape.id, geometry)
  }
  return next
}

function turn(point: Point, center: Point, degrees: number): Point {
  const radians = (degrees * Math.PI) / 180
  const dx = point.x - center.x
  const dy = point.y - center.y
  return { x: Math.round(center.x + dx * Math.cos(radians) - dy * Math.sin(radians)), y: Math.round(center.y + dx * Math.sin(radians) + dy * Math.cos(radians)) }
}

export function rotateShapes(model: SlidesModel, slideId: string, originals: readonly Shape[], layout: SlideLayout | undefined, center: Point, degrees: number): SlidesModel {
  let next = model
  for (const shape of originals) {
    const box = boxOf(shape, layout)
    if (!box) continue
    if (shape.kind === 'line') {
      next = setLineEnds(next, slideId, shape.id, turn(shape.start, center, degrees), turn(shape.end, center, degrees))
      continue
    }
    const moved = turn({ x: box.x + box.cx / 2, y: box.y + box.cy / 2 }, center, degrees)
    const rotation = (((shape.geometry?.rotation ?? 0) + degrees) % 360 + 360) % 360
    const geometry: Geometry = { ...(shape.geometry ?? { x: 0, y: 0, cx: box.cx, cy: box.cy }), x: Math.round(moved.x - box.cx / 2), y: Math.round(moved.y - box.cy / 2), cx: box.cx, cy: box.cy, rotation: Math.round(rotation * 10) / 10 }
    next = setGeometry(next, slideId, shape.id, geometry)
  }
  return next
}
