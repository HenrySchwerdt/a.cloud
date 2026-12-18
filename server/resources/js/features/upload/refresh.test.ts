import { describe, expect, test } from 'vitest'
import { REFRESH } from './uploads'

describe('the list refresh after uploads', () => {
  test('resets the paged entries, so the first page replaces the list instead of being appended to it', () => {
    expect(REFRESH.only).toContain('entries')
    expect(REFRESH.reset).toContain('entries')
  })
})
