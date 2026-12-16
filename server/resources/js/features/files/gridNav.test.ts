import { describe, expect, test } from 'vitest'
import { nextTileIndex } from './gridNav'

describe('nextTileIndex', () => {
  test('moving down from the last folder row enters the files at the same column', () => {
    expect(nextTileIndex(4, 'ArrowDown', 5, 9, 4, 3)).toBe(5)
    expect(nextTileIndex(1, 'ArrowDown', 5, 9, 4, 3)).toBe(4)
    expect(nextTileIndex(3, 'ArrowDown', 5, 9, 4, 3)).toBe(4)
  })

  test('moving up from the first file row returns to the folders', () => {
    expect(nextTileIndex(7, 'ArrowUp', 5, 9, 4, 3)).toBe(4)
    expect(nextTileIndex(5, 'ArrowUp', 5, 9, 4, 3)).toBe(4)
  })

  test('sideways moves cross sections and clamp', () => {
    expect(nextTileIndex(4, 'ArrowRight', 5, 9, 4, 3)).toBe(5)
    expect(nextTileIndex(13, 'ArrowRight', 5, 9, 4, 3)).toBe(13)
    expect(nextTileIndex(0, 'ArrowLeft', 5, 9, 4, 3)).toBe(0)
  })

  test('only files behave like a plain grid', () => {
    expect(nextTileIndex(1, 'ArrowDown', 0, 10, 4, 3)).toBe(5)
    expect(nextTileIndex(9, 'ArrowDown', 0, 10, 4, 3)).toBe(9)
  })
})
