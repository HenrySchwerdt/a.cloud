import type { Geometry, Shape, Slide } from '@/types/api'
import type { SlidesModel } from '../model'
import { nextShapeId } from './ids'
import { bodyFromText } from './textBody'

const EMU_PER_INCH = 914400

export type ShapeTool = 'textBox' | 'rect' | 'ellipse' | 'roundRect' | 'line' | 'arrow'

function centered(model: SlidesModel, cx: number, cy: number) {
  return { x: Math.round((model.size.cx - cx) / 2), y: Math.round((model.size.cy - cy) / 2), cx, cy }
}

function accent(model: SlidesModel): string {
  return model.theme.colors.accent1 ?? '#4472C4'
}

export function buildShape(model: SlidesModel, slide: Slide, tool: ShapeTool, label: string): Shape {
  const id = nextShapeId(slide)
  const base: { id: string; name: string; geometry: Geometry | null } = { id, name: `${label} ${id.slice(2)}`, geometry: null }
  if (tool === 'line' || tool === 'arrow') {
    const length = 3 * EMU_PER_INCH
    const y = Math.round(model.size.cy / 2)
    const x = Math.round((model.size.cx - length) / 2)
    return { kind: 'line', ...base, start: { x, y }, end: { x: x + length, y }, line: { color: '#000000', width: 2 }, head: null, tail: tool === 'arrow' ? 'triangle' : null }
  }
  if (tool === 'textBox') {
    return { kind: 'text', ...base, geometry: centered(model, 3 * EMU_PER_INCH, EMU_PER_INCH), placeholder: null, preset: null, fill: null, line: null, text: bodyFromText(label) }
  }
  const body = { ...bodyFromText(''), anchor: 'middle' }
  const text = { ...body, paragraphs: [{ level: 0, align: 'center', runs: [] }] }
  return { kind: 'text', ...base, geometry: centered(model, 2 * EMU_PER_INCH, 1.5 * EMU_PER_INCH), placeholder: null, preset: tool, fill: { type: 'solid', color: accent(model) }, line: { color: '#2F528F', width: 1 }, text }
}

export function buildImage(model: SlidesModel, slide: Slide, src: string, alt: string, widthPx: number, heightPx: number): Shape {
  const id = nextShapeId(slide)
  const limitCx = model.size.cx * 0.6
  const limitCy = model.size.cy * 0.7
  const ratio = widthPx / heightPx
  const cx = Math.min(limitCx, limitCy * ratio)
  const geometry = centered(model, Math.round(cx), Math.round(cx / ratio))
  return { kind: 'image', id, name: alt, geometry, alt, src, crop: null, line: null }
}
