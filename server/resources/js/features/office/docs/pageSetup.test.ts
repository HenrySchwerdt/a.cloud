import { describe, expect, test } from 'vitest'
import { PAPERS, cmOf, paperOf, parseCm, ptOf, withPaper } from './pageSetup'
import { DEFAULT_PAGE } from './model/load'

describe('page setup', () => {
  test('recognises the paper size in both orientations', () => {
    expect(paperOf(DEFAULT_PAGE)).toBe('a4')
    expect(paperOf(withPaper(DEFAULT_PAGE, 'letter', true))).toBe('letter')
  })

  test('swaps width and height for landscape', () => {
    const landscape = withPaper(DEFAULT_PAGE, 'a4', true)
    expect(landscape.width).toBe(PAPERS.a4.height)
    expect(landscape.landscape).toBe(true)
  })

  test('converts between centimetres and points', () => {
    expect(cmOf(ptOf(2.54))).toBeCloseTo(2.54, 1)
    expect(parseCm('2,5')).toBe(2.5)
    expect(parseCm('abc')).toBeNull()
    expect(parseCm('-1')).toBeNull()
  })
})
