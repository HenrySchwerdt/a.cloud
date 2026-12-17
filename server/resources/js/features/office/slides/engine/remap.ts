import type { SlidesModel } from '../model'

export function remapIds(model: SlidesModel, ids: Record<string, string>): SlidesModel {
  const mapped = (id: string) => ids[id] ?? id
  return { ...model, slides: model.slides.map((slide) => ({ ...slide, id: mapped(slide.id), shapes: slide.shapes.map((shape) => ({ ...shape, id: mapped(shape.id) })) })) }
}
