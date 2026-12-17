import type { Geometry, Shape, Slide, SlideLayout } from '@/types/api'
import { type Rect, rectOf } from './model'

const ALIASES: Record<string, string> = { ctrTitle: 'title', subTitle: 'body' }

function canonical(kind: string): string {
  return ALIASES[kind] ?? kind
}

function placeholderGeometry(layout: SlideLayout | undefined, kind: string, idx: number | null): Geometry | null {
  const boxes = layout?.placeholders ?? []
  const exact = boxes.find((box) => box.type === kind && box.idx === idx)
  const byIndex = idx === null ? undefined : boxes.find((box) => box.idx === idx)
  const byKind = boxes.find((box) => canonical(box.type) === canonical(kind))
  return (exact ?? byIndex ?? byKind)?.geometry ?? null
}

export function geometryOf(shape: Shape, layout: SlideLayout | undefined): Geometry | null {
  if (shape.geometry) return shape.geometry
  if (shape.kind !== 'text' || !shape.placeholder) return null
  return placeholderGeometry(layout, shape.placeholder.type, shape.placeholder.idx)
}

export function boxOf(shape: Shape, layout: SlideLayout | undefined): Rect | null {
  if (shape.kind === 'line') {
    const x = Math.min(shape.start.x, shape.end.x)
    const y = Math.min(shape.start.y, shape.end.y)
    return { x, y, cx: Math.abs(shape.end.x - shape.start.x), cy: Math.abs(shape.end.y - shape.start.y) }
  }
  const geometry = geometryOf(shape, layout)
  return geometry ? rectOf(geometry) : null
}

export function rotationOf(shape: Shape): number {
  return shape.geometry?.rotation ?? 0
}

export function visibleShapes(slide: Slide): Shape[] {
  return slide.shapes.filter((shape) => shape.hidden !== true)
}

export function frameOf(rect: Rect, scale: number): { left: number; top: number; width: number; height: number } {
  return { left: rect.x * scale, top: rect.y * scale, width: rect.cx * scale, height: rect.cy * scale }
}

export function pxPerEmu(widthPx: number, slideCx: number): number {
  return widthPx / slideCx
}
