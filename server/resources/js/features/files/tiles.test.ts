import { describe, expect, test } from 'vitest'
import { buildLayout, nextTileIndex, rowOfIndex, tileMetrics, tileRect, tilesInRect } from './tiles'

describe('tile layout', () => {
  const metrics = { ...tileMetrics(1000), columns: 4 }
  const layout = buildLayout(5, 9, metrics)

  test('sections get a heading and rows of at most one row of tiles', () => {
    const tiles = layout.rows.filter((row) => row.kind === 'tiles')
    expect(tiles.map((row) => row.count)).toEqual([4, 1, 4, 4, 1])
    expect(layout.rows.filter((row) => row.kind === 'heading')).toHaveLength(2)
  })

  test('rects follow the columns', () => {
    const first = tileRect(layout, 0)
    const second = tileRect(layout, 1)
    expect(first?.left).toBe(metrics.padding)
    expect((second?.left ?? 0) - (first?.right ?? 0)).toBe(metrics.gap)
    expect(tileRect(layout, 99)).toBeNull()
  })

  test('a marquee over the first row selects the first folders', () => {
    const first = tileRect(layout, 0)
    const rect = { left: 0, top: first?.top ?? 0, right: (tileRect(layout, 1)?.right ?? 0) - 1, bottom: (first?.bottom ?? 0) - 1 }
    expect(tilesInRect(layout, rect)).toEqual([0, 1])
  })

  test('rows are found by index', () => {
    expect(rowOfIndex(layout, 0)).toBe(1)
    expect(rowOfIndex(layout, 5)).toBe(layout.rows.findIndex((row) => row.kind === 'tiles' && row.section === 'files'))
  })
})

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
