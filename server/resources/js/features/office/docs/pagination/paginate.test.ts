import { describe, expect, test } from 'vitest'
import { paginate, type BlockMetric } from './paginate'

const GEO = { contentHeight: 100, gap: 20 }

function text(top: number, lines: number, lineHeight = 10): BlockMetric {
  const list = Array.from({ length: lines }, (_, i) => ({ top: top + i * lineHeight, bottom: top + (i + 1) * lineHeight }))
  return { top, bottom: top + lines * lineHeight, lines: () => list, breakable: 'lines' }
}

describe('paginate', () => {
  test('needs no break when everything fits', () => {
    expect(paginate([text(0, 5), text(60, 3)], GEO)).toEqual({ breaks: [], pages: 1, bottom: 90 })
  })

  test('breaks a long paragraph inside, between two lines', () => {
    const result = paginate([text(0, 25)], GEO)
    expect(result.breaks).toEqual([{ block: 0, line: 10, height: 20 }, { block: 0, line: 20, height: 20 }])
    expect(result.pages).toBe(3)
  })

  test('moves a short paragraph to the next page whole', () => {
    const result = paginate([text(0, 8), text(80, 3)], GEO)
    expect(result.breaks).toEqual([{ block: 1, line: null, height: 40 }])
    expect(result.pages).toBe(2)
  })

  test('keeps two lines on the next page', () => {
    const result = paginate([text(60, 5)], GEO)
    expect(result.breaks).toEqual([{ block: 0, line: 3, height: 30 }])
  })

  test('breaks where the page ends when enough lines are on both sides', () => {
    const result = paginate([text(60, 8)], GEO)
    expect(result.breaks).toEqual([{ block: 0, line: 4, height: 20 }])
  })

  test('does not leave a single line behind', () => {
    const result = paginate([text(0, 9), text(90, 4)], GEO)
    expect(result.breaks).toEqual([{ block: 1, line: null, height: 30 }])
  })

  test('lets an atomic block taller than a page overflow instead of looping', () => {
    const tall: BlockMetric = { top: 0, bottom: 250, lines: null, breakable: 'none' }
    expect(paginate([tall], GEO).pages).toBeGreaterThan(1)
  })

  test('breaks tables between rows', () => {
    const rows = [0, 1, 2, 3, 4, 5].map((i) => ({ top: i * 25, bottom: i * 25 + 25 }))
    const table: BlockMetric = { top: 0, bottom: 150, breakable: 'rows', lines: () => rows }
    const result = paginate([table], GEO)
    expect(result.breaks).toEqual([{ block: 0, line: 4, height: 20 }])
  })

  test('forces a break before a block that follows a page break', () => {
    const result = paginate([text(0, 2), { ...text(20, 2), breakBefore: true }], GEO)
    expect(result.breaks).toEqual([{ block: 1, line: null, height: 100 }])
  })

  test('a break shifts everything after it', () => {
    const result = paginate([text(0, 15), text(150, 12)], GEO)
    expect(result.breaks[0]).toEqual({ block: 0, line: 10, height: 20 })
    expect(result.breaks.length).toBeGreaterThan(1)
  })
})
