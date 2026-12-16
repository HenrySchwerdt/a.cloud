import fc from 'fast-check'
import { describe, expect, test } from 'vitest'
import { entryOf } from '@/test-utils'
import { sortEntries } from './sorting'
import { defaultSorting, nextSorting, parseParams, sortingFrom, withParams } from './viewState'

describe('sortEntries', () => {
  const entries = [
    entryOf({ id: 1, name: 'b.txt', size: 5, modifiedAt: 30 }),
    entryOf({ id: 2, name: 'a.txt', size: 50, modifiedAt: 10 }),
    entryOf({ id: 3, name: 'Zeta', isDir: true, mime: 'inode/directory', size: 0, modifiedAt: 20 }),
    entryOf({ id: 4, name: 'file10.txt', modifiedAt: 5 }),
    entryOf({ id: 5, name: 'file2.txt', modifiedAt: 6 }),
  ]

  test('folders always come first', () => {
    const sorted = sortEntries(entries, { key: 'size', dir: 'desc' }, 'en')
    expect(sorted[0]?.name).toBe('Zeta')
  })

  test('sorts names naturally', () => {
    const names = sortEntries(entries, { key: 'name', dir: 'asc' }, 'en').map((entry) => entry.name)
    expect(names).toEqual(['Zeta', 'a.txt', 'b.txt', 'file2.txt', 'file10.txt'])
  })

  test('descending reverses within groups', () => {
    const names = sortEntries(entries, { key: 'name', dir: 'desc' }, 'en').map((entry) => entry.name)
    expect(names).toEqual(['Zeta', 'file10.txt', 'file2.txt', 'b.txt', 'a.txt'])
  })

  test('sorts by modified and size', () => {
    expect(sortEntries(entries, { key: 'modified', dir: 'desc' }, 'en').map((entry) => entry.id)).toEqual([3, 1, 2, 5, 4])
    expect(sortEntries(entries, { key: 'size', dir: 'asc' }, 'en').map((entry) => entry.id)[1]).toBe(1)
  })

  test('does not mutate the input', () => {
    const copy = [...entries]
    sortEntries(entries, { key: 'name', dir: 'desc' }, 'en')
    expect(entries).toEqual(copy)
  })
})

describe('view state', () => {
  test('clicking the active column flips the direction', () => {
    expect(nextSorting({ key: 'name', dir: 'asc' }, 'name')).toEqual({ key: 'name', dir: 'desc' })
  })

  test('clicking another column starts with its natural direction', () => {
    expect(nextSorting({ key: 'name', dir: 'asc' }, 'modified')).toEqual({ key: 'modified', dir: 'desc' })
    expect(nextSorting({ key: 'size', dir: 'desc' }, 'name')).toEqual({ key: 'name', dir: 'asc' })
  })

  test('recent defaults to newest first', () => {
    expect(defaultSorting('recent')).toEqual({ key: 'modified', dir: 'desc' })
    expect(sortingFrom('my', {})).toEqual({ key: 'name', dir: 'asc' })
  })

  test('reads and writes url parameters', () => {
    expect(parseParams('/files?sort=size&dir=up&open=x&panel=details')).toEqual({
      sort: 'size',
      dir: undefined,
      panel: 'details',
      open: undefined,
    })
    expect(withParams('/files/folders/3?sort=size', { sort: null, panel: 'access' })).toBe('/files/folders/3?panel=access')
  })
})

describe('sort properties', () => {
  const entry = fc.record({
    id: fc.integer({ min: 1, max: 10_000 }),
    name: fc.string({ minLength: 1, maxLength: 8 }),
    isDir: fc.boolean(),
    size: fc.integer({ min: 0, max: 1_000_000 }),
    modifiedAt: fc.integer({ min: 0, max: 2_000_000_000 }),
  })
  const sorting = fc.record({ key: fc.constantFrom('name', 'modified', 'size'), dir: fc.constantFrom('asc', 'desc') })

  test('sorting keeps every entry exactly once and groups folders first', () => {
    fc.assert(
      fc.property(fc.array(entry, { maxLength: 40 }), sorting, (rows, order) => {
        const entries = rows.map((row, index) => entryOf({ ...row, id: index + 1 }))
        const sorted = sortEntries(entries, order, 'en')
        expect(sorted.map((item) => item.id).sort((a, b) => a - b)).toEqual(entries.map((item) => item.id).sort((a, b) => a - b))
        const firstFile = sorted.findIndex((item) => !item.isDir)
        if (firstFile >= 0) expect(sorted.slice(firstFile).every((item) => !item.isDir)).toBe(true)
      }),
    )
  })

  test('reversing the direction reverses each group by key', () => {
    fc.assert(
      fc.property(fc.array(entry, { maxLength: 30 }), (rows) => {
        const entries = rows.map((row, index) => entryOf({ ...row, id: index + 1, isDir: false }))
        const asc = sortEntries(entries, { key: 'size', dir: 'asc' }, 'en').map((item) => item.size)
        const desc = sortEntries(entries, { key: 'size', dir: 'desc' }, 'en').map((item) => item.size)
        expect(desc).toEqual([...asc].reverse())
      }),
    )
  })
})
