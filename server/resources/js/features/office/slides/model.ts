import type { Geometry, PresentationModel, Shape, Slide, SlideLayout } from '@/types/api'

export type SlidesModel = PresentationModel & { kind: 'presentation' }
export type SlidesChange = { build: () => SlidesModel }

export function mergeSlidesChange(_earlier: SlidesChange, later: SlidesChange): SlidesChange {
  return later
}

export const EMU_PER_POINT = 12700

export type Rect = { x: number; y: number; cx: number; cy: number }

export function slideOf(model: SlidesModel, id: string): Slide | undefined {
  return model.slides.find((slide) => slide.id === id)
}

export function layoutOf(model: SlidesModel, id: string): SlideLayout | undefined {
  return model.layouts.find((layout) => layout.id === id)
}

export function shapeOf(slide: Slide | undefined, id: string): Shape | undefined {
  return slide?.shapes.find((shape) => shape.id === id)
}

export function replaceSlide(model: SlidesModel, id: string, update: (slide: Slide) => Slide): SlidesModel {
  return { ...model, slides: model.slides.map((slide) => (slide.id === id ? update(slide) : slide)) }
}

export function replaceShape(model: SlidesModel, slideId: string, shapeId: string, update: (shape: Shape) => Shape): SlidesModel {
  return replaceSlide(model, slideId, (slide) => ({ ...slide, shapes: slide.shapes.map((shape) => (shape.id === shapeId ? update(shape) : shape)) }))
}

export function rectOf(geometry: Geometry): Rect {
  return { x: geometry.x, y: geometry.y, cx: geometry.cx, cy: geometry.cy }
}

export function isTextShape(shape: Shape): shape is Extract<Shape, { kind: 'text' }> {
  return shape.kind === 'text'
}
