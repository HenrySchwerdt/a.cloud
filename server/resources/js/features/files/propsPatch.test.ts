import { describe, expect, test } from 'vitest'
import { entryOf } from '@/test-utils'
import { patchEntries } from './propsPatch'
import { reduceDialog, noDialog } from './dialogState'

describe('patchEntries', () => {
  const a = entryOf({ id: 1, name: 'a' })
  const b = entryOf({ id: 2, name: 'b' })
  const folder = entryOf({ id: 10, name: 'Docs', isDir: true })
  const view = { folder, crumbs: [{ id: 10, name: 'Docs' }], entries: [a, b], total: 2, folders: 0, next: null }

  test('updates matching entries in a folder view', () => {
    const patch = patchEntries({ view }, new Set([1]), (entry) => ({ ...entry, isStarred: true }))
    expect(patch.view?.entries.map((entry) => entry.isStarred)).toEqual([true, false])
  })

  test('removes entries when the update returns null', () => {
    expect(patchEntries({ entries: [a, b] }, new Set([2]), () => null).entries).toEqual([a])
  })

  test('renaming the open folder also renames its crumb', () => {
    const patch = patchEntries({ view }, new Set([10]), (entry) => ({ ...entry, name: 'Papers' }))
    expect(patch.view?.crumbs[0]?.name).toBe('Papers')
  })

  test('returns nothing for props that are absent', () => {
    expect(patchEntries({}, new Set([1]), () => null)).toEqual({})
  })
})

describe('reduceDialog', () => {
  test('opens and closes', () => {
    const open = reduceDialog(noDialog, { type: 'open', dialog: { kind: 'newFolder' } })
    expect(open.kind).toBe('newFolder')
    expect(reduceDialog(open, { type: 'close' })).toBe(noDialog)
    expect(reduceDialog(noDialog, { type: 'close' })).toBe(noDialog)
  })

  test('opening replaces the current dialog', () => {
    const next = reduceDialog({ kind: 'newFolder' }, { type: 'open', dialog: { kind: 'emptyTrash' } })
    expect(next.kind).toBe('emptyTrash')
  })
})
