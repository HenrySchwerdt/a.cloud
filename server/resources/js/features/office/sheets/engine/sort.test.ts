import { describe, expect, test } from 'vitest'
import { compareValues } from './sort'

describe('sorting order', () => {
  test('numbers before text before booleans, blanks last in both directions', () => {
    const values = [null, 'b', 3, true, 'a', 1]
    const sorted = [...values].sort((a, b) => compareValues(a, b, true))
    expect(sorted).toEqual([1, 3, 'a', 'b', true, null])
    const reversed = [...values].sort((a, b) => compareValues(a, b, false))
    expect(reversed[reversed.length - 1]).toBeNull()
    expect(reversed[0]).toBe(true)
  })
  test('text sorts without case and numbers inside text count as numbers', () => {
    const sorted = ['b10', 'B2', 'a'].sort((a, b) => compareValues(a, b, true))
    expect(sorted).toEqual(['a', 'B2', 'b10'])
  })
})
