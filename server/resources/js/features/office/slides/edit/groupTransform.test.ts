import { describe, expect, it } from 'vitest'
import type { Shape } from '@/types/api'
import { replaceSlide } from '../model'
import { sample } from '../testModel'
import { rotateShapes, scaleShapes } from './groupTransform'

function box(id: string, x: number, y: number, cx: number, cy: number): Shape {
  return { kind: 'text', id, name: id, geometry: { x, y, cx, cy }, placeholder: null, preset: 'rect', fill: null, line: null, text: { paragraphs: [{ level: 0, runs: [] }] } }
}

describe('group transforms', () => {
  const shapes = [box('a', 0, 0, 100, 100), box('b', 200, 100, 100, 100)]
  const model = replaceSlide(sample(), 's1', (slide) => ({ ...slide, shapes }))
  const geometry = (next: typeof model, id: string) => next.slides[0]?.shapes.find((shape) => shape.id === id)?.geometry

  it('scales every shape with the union box', () => {
    const next = scaleShapes(model, 's1', shapes, undefined, { x: 0, y: 0, cx: 300, cy: 200 }, { x: 0, y: 0, cx: 600, cy: 400 })
    expect(geometry(next, 'a')).toMatchObject({ x: 0, y: 0, cx: 200, cy: 200 })
    expect(geometry(next, 'b')).toMatchObject({ x: 400, y: 200, cx: 200, cy: 200 })
  })

  it('rotates positions around the group centre and adds the angle', () => {
    const next = rotateShapes(model, 's1', shapes, undefined, { x: 150, y: 100 }, 180)
    expect(geometry(next, 'a')).toMatchObject({ x: 200, y: 100, rotation: 180 })
    expect(geometry(next, 'b')).toMatchObject({ x: 0, y: 0, rotation: 180 })
  })
})
