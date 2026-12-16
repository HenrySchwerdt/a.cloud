import { afterEach, describe, expect, test } from 'vitest'
import type { FileEntry } from '@/types/api'
import { appendPaged, patchPaged, setPaged, peekPaged } from './pagedEntries'

function entry(id: number, name: string): FileEntry {
  return { id, name, isDir: false, size: 1, mime: 'text/plain', etag: 'e', modifiedAt: 1, createdAt: 1, trashedAt: null, owner: { id: 1, username: 'a', displayName: 'A' }, modifiedBy: null, canEdit: true, canDelete: true, canShare: true, isMount: false, isStarred: false, isShared: false, hasThumbnail: false, place: null }
}

afterEach(() => setPaged(null))

describe('paged entries', () => {
  test('a patch changes later pages and the revert brings them back', () => {
    setPaged({ key: 'k', entries: [entry(1, 'a'), entry(2, 'b')], next: null, whole: false })
    const revert = patchPaged(new Set([2]), (current) => ({ ...current, name: 'renamed' }))
    expect(peekPaged()?.entries[1]?.name).toBe('renamed')
    revert()
    expect(peekPaged()?.entries[1]?.name).toBe('b')
  })

  test('removing an entry and reverting puts it back', () => {
    setPaged({ key: 'k', entries: [entry(1, 'a'), entry(2, 'b')], next: null, whole: false })
    const revert = patchPaged(new Set([1]), () => null)
    expect(peekPaged()?.entries.map((item) => item.id)).toEqual([2])
    revert()
    expect(peekPaged()?.entries.map((item) => item.id).sort()).toEqual([1, 2])
  })

  test('appending skips known ids and moves the cursor', () => {
    setPaged({ key: 'k', entries: [entry(1, 'a')], next: 'c1', whole: false })
    appendPaged('k', [entry(1, 'a'), entry(3, 'c')], 'c2')
    expect(peekPaged()).toMatchObject({ next: 'c2' })
    expect(peekPaged()?.entries).toHaveLength(2)
  })
})
