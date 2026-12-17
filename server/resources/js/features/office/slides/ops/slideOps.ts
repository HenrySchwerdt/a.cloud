import type { Shape, Slide, SlideLayout } from '@/types/api'
import { layoutOf, replaceSlide, slideOf, type SlidesModel } from '../model'
import { freshSlideId } from './ids'
import { bodyFromText, emptyBody, isEmptyBody } from './textBody'

function placeholderShapes(layout: SlideLayout): Shape[] {
  return layout.placeholders.map((box, index): Shape => ({
    kind: 'text', id: `sh${index + 2}`, name: `${box.type} ${index + 1}`, geometry: null,
    placeholder: { type: box.type, idx: box.idx }, preset: null, fill: null, line: null, text: emptyBody(),
  }))
}

export function newSlide(model: SlidesModel, layoutId: string): Slide {
  const layout = layoutOf(model, layoutId) ?? model.layouts[0]
  return { id: freshSlideId(), layoutId: layout?.id ?? layoutId, hidden: false, hasTransition: false, background: null, shapes: layout ? placeholderShapes(layout) : [], notes: null }
}

export function insertSlide(model: SlidesModel, slide: Slide, afterId: string | null): SlidesModel {
  const at = afterId === null ? model.slides.length : model.slides.findIndex((item) => item.id === afterId) + 1
  return { ...model, slides: [...model.slides.slice(0, at), slide, ...model.slides.slice(at)] }
}

export function addSlide(model: SlidesModel, afterId: string | null, layoutId: string): { model: SlidesModel; id: string } {
  const slide = newSlide(model, layoutId)
  return { model: insertSlide(model, slide, afterId), id: slide.id }
}

export function duplicateSlide(model: SlidesModel, id: string): { model: SlidesModel; id: string } {
  const source = slideOf(model, id)
  if (!source) return { model, id }
  const copy: Slide = { ...structuredClone(source), id: freshSlideId() }
  return { model: insertSlide(model, copy, id), id: copy.id }
}

export function deleteSlide(model: SlidesModel, id: string): { model: SlidesModel; id: string } {
  if (model.slides.length <= 1) return { model, id }
  const index = model.slides.findIndex((slide) => slide.id === id)
  const slides = model.slides.filter((slide) => slide.id !== id)
  return { model: { ...model, slides }, id: slides[Math.min(index, slides.length - 1)]?.id ?? id }
}

export function moveSlide(model: SlidesModel, id: string, to: number): SlidesModel {
  const from = model.slides.findIndex((slide) => slide.id === id)
  if (from < 0 || from === to) return model
  const slides = [...model.slides]
  const [moved] = slides.splice(from, 1)
  if (!moved) return model
  slides.splice(Math.max(0, Math.min(slides.length, to)), 0, moved)
  return { ...model, slides }
}

export function applyLayout(model: SlidesModel, slideId: string, layoutId: string): SlidesModel {
  const layout = layoutOf(model, layoutId)
  if (!layout) return model
  return replaceSlide(model, slideId, (slide) => {
    const wanted = layout.placeholders
    const kept = slide.shapes.filter((shape) => shape.kind !== 'text' || !shape.placeholder || !isEmptyBody(shape.text) || wanted.some((box) => box.type === shape.placeholder?.type && box.idx === shape.placeholder?.idx))
    const missing = placeholderShapes(layout).filter((candidate) => candidate.kind === 'text' && !kept.some((shape) => shape.kind === 'text' && shape.placeholder?.type === candidate.placeholder?.type && shape.placeholder?.idx === candidate.placeholder?.idx))
    const taken = new Set(kept.map((shape) => shape.id))
    let next = 2
    const fresh = missing.map((shape) => {
      while (taken.has(`sh${next}`)) next += 1
      taken.add(`sh${next}`)
      return { ...shape, id: `sh${next}` }
    })
    return { ...slide, layoutId, shapes: [...kept, ...fresh] }
  })
}

export function setBackground(model: SlidesModel, slideId: string, color: string | null): SlidesModel {
  return replaceSlide(model, slideId, (slide) => ({ ...slide, background: color === null ? null : { type: 'solid', color } }))
}

export function setNotes(model: SlidesModel, slideId: string, text: string): SlidesModel {
  return replaceSlide(model, slideId, (slide) => ({ ...slide, notes: text.trim() === '' && slide.notes === null ? null : bodyFromText(text) }))
}

export function toggleHidden(model: SlidesModel, slideId: string): SlidesModel {
  return replaceSlide(model, slideId, (slide) => ({ ...slide, hidden: !slide.hidden }))
}
