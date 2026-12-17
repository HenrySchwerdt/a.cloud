import type { Fill, Geometry, Line, Shape, SlideParagraph, TextBody } from '@/types/api'
import { replaceShape, replaceSlide, shapeOf, slideOf, type SlidesModel } from '../model'
import { nextShapeId } from './ids'
import { allRuns, mapRuns } from './textBody'

export function insertShape(model: SlidesModel, slideId: string, shape: Shape): SlidesModel {
  return replaceSlide(model, slideId, (slide) => ({ ...slide, shapes: [...slide.shapes, shape] }))
}

export function deleteShapes(model: SlidesModel, slideId: string, ids: readonly string[]): SlidesModel {
  return replaceSlide(model, slideId, (slide) => ({ ...slide, shapes: slide.shapes.filter((shape) => !ids.includes(shape.id)) }))
}

export function setGeometry(model: SlidesModel, slideId: string, id: string, geometry: Geometry): SlidesModel {
  return replaceShape(model, slideId, id, (shape) => {
    if (shape.kind !== 'line') return { ...shape, geometry }
    const flipH = shape.end.x < shape.start.x
    const flipV = shape.end.y < shape.start.y
    const start = { x: flipH ? geometry.x + geometry.cx : geometry.x, y: flipV ? geometry.y + geometry.cy : geometry.y }
    const end = { x: flipH ? geometry.x : geometry.x + geometry.cx, y: flipV ? geometry.y : geometry.y + geometry.cy }
    return { ...shape, start, end }
  })
}

export function setLineEnds(model: SlidesModel, slideId: string, id: string, start: { x: number; y: number }, end: { x: number; y: number }): SlidesModel {
  return replaceShape(model, slideId, id, (shape) => (shape.kind === 'line' ? { ...shape, start, end } : shape))
}

export function setText(model: SlidesModel, slideId: string, id: string, text: TextBody): SlidesModel {
  return replaceShape(model, slideId, id, (shape) => (shape.kind === 'text' ? { ...shape, text } : shape))
}

export function setFill(model: SlidesModel, slideId: string, ids: readonly string[], color: string | null): SlidesModel {
  const fill: Fill = color === null ? { type: 'none' } : { type: 'solid', color }
  return ids.reduce((next, id) => replaceShape(next, slideId, id, (shape) => (shape.kind === 'text' ? { ...shape, fill } : shape)), model)
}

export function setOutline(model: SlidesModel, slideId: string, ids: readonly string[], color: string | null, width?: number): SlidesModel {
  return ids.reduce((next, id) => replaceShape(next, slideId, id, (shape) => {
    if (shape.kind !== 'text' && shape.kind !== 'line' && shape.kind !== 'image') return shape
    const previous: Line | null = shape.line
    const line: Line | null = color === null && shape.kind !== 'line' ? null : { color: color ?? previous?.color ?? '#000000', width: width ?? previous?.width ?? 1 }
    return { ...shape, line }
  }), model)
}

export function reorder(model: SlidesModel, slideId: string, ids: readonly string[], direction: 'front' | 'back' | 'forward' | 'backward'): SlidesModel {
  return replaceSlide(model, slideId, (slide) => {
    const picked = slide.shapes.filter((shape) => ids.includes(shape.id))
    const rest = slide.shapes.filter((shape) => !ids.includes(shape.id))
    if (direction === 'front') return { ...slide, shapes: [...rest, ...picked] }
    if (direction === 'back') return { ...slide, shapes: [...picked, ...rest] }
    const shapes = [...slide.shapes]
    const order = direction === 'forward' ? [...shapes.keys()].reverse() : [...shapes.keys()]
    for (const index of order) {
      const target = index + (direction === 'forward' ? 1 : -1)
      const current = shapes[index]
      const other = shapes[target]
      if (current && other && ids.includes(current.id) && !ids.includes(other.id)) [shapes[index], shapes[target]] = [other, current]
    }
    return { ...slide, shapes }
  })
}

export function cloneShapes(model: SlidesModel, slideId: string, shapes: readonly Shape[], offset: number): { model: SlidesModel; ids: string[] } {
  let next = model
  const ids: string[] = []
  for (const source of shapes) {
    const slide = slideOf(next, slideId)
    if (!slide) break
    const id = nextShapeId(slide)
    const moved = structuredClone(source)
    moved.id = id
    if (moved.kind === 'line') {
      moved.start = { x: moved.start.x + offset, y: moved.start.y + offset }
      moved.end = { x: moved.end.x + offset, y: moved.end.y + offset }
    } else if (moved.geometry) moved.geometry = { ...moved.geometry, x: moved.geometry.x + offset, y: moved.geometry.y + offset }
    if (moved.kind === 'text') moved.placeholder = null
    ids.push(id)
    next = insertShape(next, slideId, moved)
  }
  return { model: next, ids }
}

type TextRunStyle = { bold?: boolean; italic?: boolean; underline?: boolean; strike?: boolean; size?: number; color?: string; fontFamily?: string; href?: string }

export function styleShapes(model: SlidesModel, slideId: string, ids: readonly string[], style: TextRunStyle): SlidesModel {
  return ids.reduce((next, id) => replaceShape(next, slideId, id, (shape) => (shape.kind === 'text' ? { ...shape, text: mapRuns(shape.text, (run) => ({ ...run, ...style })) } : shape)), model)
}

export function shapesHave(model: SlidesModel, slideId: string, ids: readonly string[], key: 'bold' | 'italic' | 'underline'): boolean {
  const slide = slideOf(model, slideId)
  const texts = ids.flatMap((id) => { const shape = shapeOf(slide, id); return shape?.kind === 'text' ? [shape.text] : [] })
  return texts.length > 0 && texts.every((text) => allRuns(text, (run) => run[key] === true))
}

export function alignShapes(model: SlidesModel, slideId: string, ids: readonly string[], align: string): SlidesModel {
  const apply = (paragraph: SlideParagraph): SlideParagraph => ({ ...paragraph, align })
  return ids.reduce((next, id) => replaceShape(next, slideId, id, (shape) => (shape.kind === 'text' ? { ...shape, text: { ...shape.text, paragraphs: shape.text.paragraphs.map(apply) } } : shape)), model)
}

export function bulletShapes(model: SlidesModel, slideId: string, ids: readonly string[]): SlidesModel {
  return ids.reduce((next, id) => replaceShape(next, slideId, id, (shape) => {
    if (shape.kind !== 'text') return shape
    const on = shape.text.paragraphs.every((paragraph) => paragraph.bullet?.kind === 'char')
    const paragraphs = shape.text.paragraphs.map((paragraph): SlideParagraph => ({ ...paragraph, bullet: on ? { kind: 'none' } : { kind: 'char', char: '•' } }))
    return { ...shape, text: { ...shape.text, paragraphs } }
  }), model)
}
