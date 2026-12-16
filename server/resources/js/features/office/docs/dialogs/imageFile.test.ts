import { describe, expect, test } from 'vitest'
import { fitPoints } from './imageFile'

describe('fitPoints', () => {
  test('keeps small images at their natural point size', () => {
    expect(fitPoints(400, 200, 468)).toEqual({ width: 300, height: 150 })
  })

  test('scales wide images to the text width and keeps the ratio', () => {
    const fitted = fitPoints(2000, 1000, 468)
    expect(fitted.width).toBe(468)
    expect(fitted.height).toBeCloseTo(234)
  })
})
