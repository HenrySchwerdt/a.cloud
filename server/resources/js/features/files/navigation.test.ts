import { describe, expect, test } from 'vitest'
import { entryOf } from '@/test-utils'
import { availableActions } from './entryActions'
import { nextIndex } from './gridNav'
import { indicesInRect, normalizeRect, type ItemLayout } from './marquee'

describe('nextIndex', () => {
  test('list navigation moves by one row', () => {
    expect(nextIndex(2, 'ArrowDown', 10, 1, 10)).toBe(3)
    expect(nextIndex(0, 'ArrowUp', 10, 1, 10)).toBe(0)
    expect(nextIndex(9, 'ArrowDown', 10, 1, 10)).toBe(9)
  })

  test('grid navigation moves by columns and cells', () => {
    expect(nextIndex(1, 'ArrowDown', 10, 4, 3)).toBe(5)
    expect(nextIndex(8, 'ArrowDown', 10, 4, 3)).toBe(8)
    expect(nextIndex(5, 'ArrowUp', 10, 4, 3)).toBe(1)
    expect(nextIndex(5, 'ArrowLeft', 10, 4, 3)).toBe(4)
    expect(nextIndex(9, 'ArrowRight', 10, 4, 3)).toBe(9)
  })

  test('home, end and paging clamp', () => {
    expect(nextIndex(5, 'Home', 10, 1, 4)).toBe(0)
    expect(nextIndex(5, 'End', 10, 1, 4)).toBe(9)
    expect(nextIndex(5, 'PageDown', 10, 1, 4)).toBe(9)
    expect(nextIndex(-1, 'ArrowDown', 10, 1, 4)).toBe(0)
    expect(nextIndex(0, 'ArrowDown', 0, 1, 4)).toBe(-1)
  })
})

describe('indicesInRect', () => {
  const layout: ItemLayout = { count: 10, columns: 4, itemWidth: 100, itemHeight: 80, gap: 10, paddingLeft: 0, paddingTop: 0 }

  test('finds items overlapped by the rectangle', () => {
    expect(indicesInRect(normalizeRect(5, 5, 95, 75), layout)).toEqual([0])
    expect(indicesInRect(normalizeRect(50, 50, 150, 120), layout)).toEqual([0, 1, 4, 5])
  })

  test('ignores gaps and empty cells', () => {
    expect(indicesInRect(normalizeRect(101, 0, 109, 79), layout)).toEqual([])
    expect(indicesInRect(normalizeRect(0, 190, 450, 260), layout)).toEqual([8, 9])
  })

  test('works for a one column list', () => {
    const list: ItemLayout = { count: 5, columns: 1, itemWidth: 500, itemHeight: 48, gap: 0, paddingLeft: 0, paddingTop: 40 }
    expect(indicesInRect(normalizeRect(10, 100, 20, 150), list)).toEqual([1, 2])
  })
})

describe('availableActions', () => {
  const file = entryOf({ id: 1 })
  const folder = entryOf({ id: 2, isDir: true, mime: 'inode/directory' })

  test('single file in a folder offers everything', () => {
    const actions = availableActions([file], { view: 'my', inFolder: true })
    expect(actions).toEqual(['open', 'download', 'share', 'star', 'rename', 'move', 'copy', 'details', 'trash'])
  })

  test('folders cannot be downloaded or copied', () => {
    const actions = availableActions([folder], { view: 'my', inFolder: true })
    expect(actions).not.toContain('download')
    expect(actions).not.toContain('copy')
  })

  test('multi selection hides single item actions', () => {
    const actions = availableActions([file, folder], { view: 'my', inFolder: true })
    expect(actions).toEqual(['star', 'move', 'trash'])
  })

  test('lists without a known parent cannot move or rename', () => {
    const actions = availableActions([file], { view: 'recent', inFolder: false })
    expect(actions).not.toContain('rename')
    expect(actions).not.toContain('move')
  })

  test('read only entries cannot be edited or trashed', () => {
    const locked = entryOf({ canEdit: false, canDelete: false, canShare: false })
    const actions = availableActions([locked], { view: 'my', inFolder: true })
    expect(actions).toEqual(['open', 'download', 'star', 'details'])
  })

  test('starred entries offer unstar and trash offers restore', () => {
    expect(availableActions([entryOf({ isStarred: true })], { view: 'my', inFolder: true })).toContain('unstar')
    expect(availableActions([file], { view: 'trash', inFolder: false })).toEqual(['restore', 'purge'])
  })
})
