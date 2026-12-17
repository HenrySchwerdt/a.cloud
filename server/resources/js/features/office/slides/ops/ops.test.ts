import { describe, expect, it } from 'vitest'
import type { Shape } from '@/types/api'
import { SlidesStore } from '../engine/SlidesStore'
import * as actions from '../engine/actions'
import { sample } from '../testModel'
import { slideOf } from '../model'
import { nextShapeId } from './ids'
import { buildShape } from './newShapes'
import { addSlide, applyLayout, deleteSlide, duplicateSlide, moveSlide, setBackground, setNotes } from './slideOps'
import { alignBoxes, distributeShapes, hasShadow, toggleShadow } from './arrangeOps'
import { alignShapes, bulletShapes, cloneShapes, reorder, setGeometry, shapesHave, styleShapes } from './shapeOps'

describe('slide ops', () => {
  it('adds a slide after another with placeholders of the layout', () => {
    const { model, id } = addSlide(sample(), 's1', 'slideLayout2')
    expect(model.slides.map((slide) => slide.id)).toEqual(['s1', id, 's2'])
    expect(slideOf(model, id)?.shapes.map((shape) => shape.kind === 'text' && shape.placeholder?.type)).toEqual(['title', 'body'])
  })

  it('duplicates, deletes and moves slides but keeps the last slide', () => {
    const copy = duplicateSlide(sample(), 's1')
    expect(copy.model.slides).toHaveLength(3)
    expect(copy.model.slides[1]?.id).toBe(copy.id)
    expect(copy.id).not.toBe('s1')
    const moved = moveSlide(sample(), 's1', 1)
    expect(moved.slides.map((slide) => slide.id)).toEqual(['s2', 's1'])
    const one = deleteSlide(deleteSlide(sample(), 's1').model, 's2')
    expect(one.model.slides).toHaveLength(1)
  })

  it('applies a layout, keeps filled placeholders and drops empty ones that no longer exist', () => {
    const model = applyLayout(sample(), 's1', 'slideLayout3')
    expect(slideOf(model, 's1')?.layoutId).toBe('slideLayout3')
    const kept = slideOf(model, 's1')?.shapes.map((shape) => shape.name)
    expect(kept).toContain('Title 1')
    expect(kept).not.toContain('Empty body')
  })

  it('sets background and notes', () => {
    const model = setNotes(setBackground(sample(), 's1', '#112233'), 's1', 'one\ntwo')
    expect(slideOf(model, 's1')?.background).toEqual({ type: 'solid', color: '#112233' })
    expect(slideOf(model, 's1')?.notes?.paragraphs).toHaveLength(2)
    expect(slideOf(setBackground(model, 's1', null), 's1')?.background).toBeNull()
  })
})

describe('shape ops', () => {
  it('gives new shapes ids after the highest on the slide', () => {
    const slide = slideOf(sample(), 's1')
    expect(slide && nextShapeId(slide)).toBe('sh5')
  })

  it('builds rect, ellipse, text box, line and arrow in the middle of the slide', () => {
    const model = sample()
    const slide = slideOf(model, 's1')
    if (!slide) throw new Error('slide')
    const kinds = (['rect', 'ellipse', 'textBox', 'line', 'arrow'] as const).map((tool) => buildShape(model, slide, tool, 'x'))
    expect(kinds.map((shape) => shape.kind)).toEqual(['text', 'text', 'text', 'line', 'line'])
    const ellipse = kinds[1]
    expect(ellipse?.kind === 'text' && ellipse.preset).toBe('ellipse')
    const arrow = kinds[4]
    expect(arrow?.kind === 'line' && arrow.tail).toBe('triangle')
    const box = kinds[0]
    expect(box?.geometry && box.geometry.x * 2 + box.geometry.cx).toBe(model.size.cx)
  })

  it('moves lines through their ends and keeps flips', () => {
    const model = setGeometry(sample(), 's1', 'sh4', { x: 100, y: 200, cx: 1000, cy: 500 })
    const line = slideOf(model, 's1')?.shapes.find((shape): shape is Extract<Shape, { kind: 'line' }> => shape.kind === 'line')
    expect(line?.start).toEqual({ x: 100, y: 200 })
    expect(line?.end).toEqual({ x: 1100, y: 700 })
  })

  it('styles every run of the selected shapes and reports the toggle state', () => {
    const bold = styleShapes(sample(), 's1', ['sh2'], { bold: true })
    expect(shapesHave(bold, 's1', ['sh2'], 'bold')).toBe(true)
    expect(shapesHave(sample(), 's1', ['sh2'], 'bold')).toBe(false)
  })

  it('aligns and bullets paragraphs', () => {
    const centered = alignShapes(sample(), 's1', ['sh2'], 'center')
    const shape = slideOf(centered, 's1')?.shapes[0]
    expect(shape?.kind === 'text' && shape.text.paragraphs[0]?.align).toBe('center')
    const bulleted = bulletShapes(sample(), 's1', ['sh2'])
    const again = bulletShapes(bulleted, 's1', ['sh2'])
    const first = slideOf(bulleted, 's1')?.shapes[0]
    const last = slideOf(again, 's1')?.shapes[0]
    expect(first?.kind === 'text' && first.text.paragraphs[0]?.bullet).toEqual({ kind: 'char', char: '•' })
    expect(last?.kind === 'text' && last.text.paragraphs[0]?.bullet).toEqual({ kind: 'none' })
  })

  it('clones shapes with fresh ids, offset, and without placeholders', () => {
    const slide = slideOf(sample(), 's1')
    const source = slide?.shapes[0]
    if (!source) throw new Error('shape')
    const copy = cloneShapes(sample(), 's1', [source], 1000)
    expect(copy.ids).toEqual(['sh5'])
    const added = slideOf(copy.model, 's1')?.shapes.at(-1)
    expect(added?.kind === 'text' && added.placeholder).toBeNull()
  })

  it('brings shapes to the front and back', () => {
    const front = reorder(sample(), 's1', ['sh2'], 'front')
    expect(slideOf(front, 's1')?.shapes.at(-1)?.id).toBe('sh2')
    const back = reorder(front, 's1', ['sh2'], 'back')
    expect(slideOf(back, 's1')?.shapes[0]?.id).toBe('sh2')
    const forward = reorder(sample(), 's1', ['sh2'], 'forward')
    expect(slideOf(forward, 's1')?.shapes[1]?.id).toBe('sh2')
  })
})

describe('store', () => {
  const store = () => {
    const changes: number[] = []
    const instance = new SlidesStore(sample(), { writable: true, onChange: () => changes.push(1) })
    return { instance, changes }
  }

  it('undoes and redoes whole edits and reports each edit as one change', () => {
    const { instance, changes } = store()
    actions.insertSlideAfter(instance, null)
    expect(instance.getState().model.slides).toHaveLength(3)
    actions.deleteCurrent(instance)
    expect(instance.getState().model.slides).toHaveLength(2)
    instance.undo()
    expect(instance.getState().model.slides).toHaveLength(3)
    instance.redo()
    expect(instance.getState().model.slides).toHaveLength(2)
    expect(changes).toHaveLength(4)
  })

  it('merges a drag gesture into a single undo step', () => {
    const { instance, changes } = store()
    instance.beginGesture()
    for (const x of [10, 20, 30]) instance.edit(setGeometry(instance.getState().model, 's1', 'sh2', { x, y: 0, cx: 100, cy: 100 }))
    expect(changes).toHaveLength(0)
    instance.endGesture()
    expect(changes).toHaveLength(1)
    instance.undo()
    expect(slideOf(instance.getState().model, 's1')?.shapes[0]?.geometry).toEqual({ x: 0, y: 0, cx: 1000, cy: 500 })
  })

  it('does not edit a read-only deck', () => {
    const instance = new SlidesStore(sample(), { writable: false, onChange: () => undefined })
    actions.insertSlideAfter(instance, null)
    expect(instance.getState().model.slides).toHaveLength(2)
  })

  it('maps client ids to the ids of the saved file in the model and in history', () => {
    const { instance } = store()
    actions.insertSlideAfter(instance, null)
    const id = instance.getState().currentId
    instance.remap({ [id]: 'sl99' })
    expect(instance.getState().currentId).toBe('sl99')
    instance.undo()
    instance.redo()
    expect(instance.getState().model.slides.map((slide) => slide.id)).toContain('sl99')
  })
})

describe('arrange ops', () => {
  const boxes = (): ReturnType<typeof sample> => {
    const model = sample()
    const body = { paragraphs: [{ level: 0, runs: [] }] }
    const make = (id: string, x: number, y: number): Shape => ({ kind: 'text', id, name: id, geometry: { x, y, cx: 100, cy: 100 }, placeholder: null, preset: 'rect', fill: null, line: null, text: body })
    return { ...model, slides: model.slides.map((slide) => (slide.id === 's1' ? { ...slide, shapes: [make('a', 0, 0), make('b', 150, 40), make('c', 1000, 90)] } : slide)) }
  }
  const at = (model: ReturnType<typeof sample>, id: string) => slideOf(model, 's1')?.shapes.find((shape) => shape.id === id)?.geometry

  it('aligns to the selection and distributes evenly', () => {
    const left = alignBoxes(boxes(), 's1', ['a', 'b', 'c'], undefined, 'right')
    expect(at(left, 'a')?.x).toBe(1000)
    const spread = distributeShapes(boxes(), 's1', ['a', 'b', 'c'], undefined, 'horizontal')
    expect(at(spread, 'b')?.x).toBe(500)
  })

  it('aligns a single shape to the slide and toggles shadows', () => {
    const centred = alignBoxes(boxes(), 's1', ['a'], undefined, 'center')
    expect(at(centred, 'a')?.x).toBe((12192000 - 100) / 2)
    const on = toggleShadow(boxes(), 's1', ['a', 'b'])
    expect(hasShadow(on, 's1', ['a'])).toBe(true)
    expect(hasShadow(toggleShadow(on, 's1', ['a', 'b']), 's1', ['a'])).toBe(false)
  })
})
