import { describe, expect, test } from 'vitest'
import { entryOf } from '@/test-utils'
import { noFilters } from '../filters'
import { filterSuggestions } from './filterSuggestions'

describe('suggestion filters', () => {
  const folder = entryOf({ id: 1, isDir: true })
  const file = entryOf({ id: 2, isDir: false })
  const home = { folders: [folder], files: [{ entry: file, reason: 'opened_by_me' as const, at: 100, by: null }] }

  test('preserves suggestions and their reasons without filters', () => {
    expect(filterSuggestions(home, noFilters, 100)).toEqual(home)
  })

  test('filters folders and files together', () => {
    expect(filterSuggestions(home, { ...noFilters, kind: 'folder' }, 100)).toEqual({ folders: [folder], files: [] })
  })
})
