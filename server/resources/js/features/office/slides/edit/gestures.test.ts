import { describe, expect, it } from 'vitest'
import { angleOf, GRID_EMU, lines, resize, snapMove, union } from './gestures'

const slide = { cx: 12192000, cy: 6858000 }

describe('slide gestures', () => {
  it('snaps a moving box centre to the slide centre', () => {
    const guides = lines([], slide)
    const result = snapMove({ x: 0, y: 0, cx: 2000000, cy: 1000000 }, 5100000, 100000, guides, 60000, false)
    expect(result.rect.x + 1000000).toBe(slide.cx / 2)
    expect(result.shown.x).toBe(slide.cx / 2)
  })

  it('snaps to the grid when no guide is near', () => {
    const result = snapMove({ x: 0, y: 0, cx: 100, cy: 100 }, 1000000, 1000000, { xs: [], ys: [] }, 100, true)
    expect(result.rect.x % GRID_EMU).toBe(0)
    expect(result.shown).toEqual({ x: null, y: null })
  })

  it('resizes from the north west corner and keeps a minimum size', () => {
    const grown = resize({ x: 1000000, y: 1000000, cx: 2000000, cy: 1000000 }, 'nw', -500000, -250000, false)
    expect(grown).toEqual({ x: 500000, y: 750000, cx: 2500000, cy: 1250000 })
    const tiny = resize({ x: 0, y: 0, cx: 1000000, cy: 1000000 }, 'e', -5000000, 0, false)
    expect(tiny.cx).toBe(91440)
  })

  it('keeps the ratio on corner handles', () => {
    const result = resize({ x: 0, y: 0, cx: 2000000, cy: 1000000 }, 'se', 1000000, 0, true)
    expect(result.cx / result.cy).toBe(2)
  })

  it('rotates by the pointer angle and snaps to 15 degrees', () => {
    expect(angleOf({ x: 0, y: 0 }, { x: 10, y: 0 }, false)).toBe(180 - 90)
    expect(angleOf({ x: 0, y: 0 }, { x: 10, y: -1 }, true) % 15).toBe(0)
  })

  it('unites boxes', () => {
    expect(union([{ x: 0, y: 0, cx: 10, cy: 10 }, { x: 20, y: 5, cx: 10, cy: 10 }])).toEqual({ x: 0, y: 0, cx: 30, cy: 15 })
    expect(union([])).toBeNull()
  })
})
