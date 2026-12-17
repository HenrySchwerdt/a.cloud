import { describe, expect, test } from 'vitest'
import { entryOf } from '@/test-utils'
import { newTarget } from './NewMenu'

describe('newTarget', () => {
  test('a folder page offers creating in that folder', () => {
    expect(newTarget(entryOf({ id: 7, isDir: true }))).toEqual({ parentId: 7, canWrite: true })
  })

  test('a read only folder offers nothing', () => {
    expect(newTarget(entryOf({ id: 7, isDir: true, canEdit: false })).canWrite).toBe(false)
  })

  test('pages without a folder offer nothing', () => {
    expect(newTarget(undefined)).toEqual({ parentId: null, canWrite: false })
  })
})
