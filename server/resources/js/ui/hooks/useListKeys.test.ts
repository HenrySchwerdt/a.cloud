import { describe, expect, test } from 'vitest'
import { LIST_ROW } from './useListKeys'

describe('useListKeys', () => {
  test('rows are marked with data-row', () => {
    expect(LIST_ROW).toBe('[data-row]')
  })
})
