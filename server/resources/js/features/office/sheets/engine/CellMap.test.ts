import { describe, expect, test } from 'vitest'
import { CellMap } from './CellMap'
import { posKey } from './addr'

describe('CellMap', () => {
  test('reads, counts and iterates like a map', () => {
    const map = CellMap.from([[posKey(0, 0), 'a'], [posKey(40, 3), 'b'], [posKey(5000, 1), 'c']])
    expect(map.size).toBe(3)
    expect(map.get(posKey(40, 3))).toBe('b')
    expect(map.has(posKey(1, 1))).toBe(false)
    expect([...map.keys()].sort((a, b) => a - b)).toEqual([posKey(0, 0), posKey(40, 3), posKey(5000, 1)])
    expect([...map.values()].sort()).toEqual(['a', 'b', 'c'])
    expect(new Map(map).size).toBe(3)
  })

  test('with returns a new map and leaves the old one alone', () => {
    const before = CellMap.from([[posKey(0, 0), 'a']])
    const after = before.with([[posKey(0, 0), 'z'], [posKey(1, 1), 'n'], [posKey(9, 9), null]])
    expect(before.get(posKey(0, 0))).toBe('a')
    expect(after.get(posKey(0, 0))).toBe('z')
    expect(after.size).toBe(2)
    expect(after.with([[posKey(1, 1), null]]).size).toBe(1)
  })

  test('without a change the same map comes back', () => {
    const map = CellMap.from([[posKey(0, 0), 'a']])
    expect(map.with([])).toBe(map)
    expect(map.with([[posKey(3, 3), null]])).toBe(map)
  })

  test('blocks of rows that were not touched are shared, not copied', () => {
    const entries: [number, number][] = []
    for (let row = 0; row < 1000; row++) for (let col = 0; col < 20; col++) entries.push([posKey(row, col), row])
    const before = CellMap.from(entries)
    const after = before.with([[posKey(500, 2), -1]])
    expect(after.sharesBlockWith(before, posKey(0, 0))).toBe(true)
    expect(after.sharesBlockWith(before, posKey(999, 19))).toBe(true)
    expect(after.sharesBlockWith(before, posKey(500, 0))).toBe(false)
    expect(after.size).toBe(before.size)
  })

  test('emptied blocks disappear', () => {
    const map = CellMap.from([[posKey(100, 0), 'a']]).with([[posKey(100, 0), null]])
    expect(map.size).toBe(0)
    expect([...map]).toEqual([])
  })
})
