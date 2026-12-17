import type { Shape } from '@/types/api'
import type { SlidesModel } from '../model'

export function remapIds(model: SlidesModel, ids: Record<string, string>): SlidesModel {
  const mapped = (id: string) => ids[id] ?? id
  return { ...model, slides: model.slides.map((slide) => ({ ...slide, id: mapped(slide.id), shapes: slide.shapes.map((shape) => remapShape(shape, mapped)) })) }
}

function remapShape(shape: Shape, mapped: (id: string) => string): Shape {
  if (shape.kind !== 'table') return { ...shape, id: mapped(shape.id) }
  return { ...shape, id: mapped(shape.id), columnIds: shape.columnIds?.map(mapped), rows: shape.rows.map((row) => ({ ...row, id: mapped(row.id) })) }
}
