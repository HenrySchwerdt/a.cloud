import { expect, test } from 'vitest'
import { creations } from './create'

test('New offers each Office format once, even without calling enabled', () => {
  for (const calls of [false, true]) {
    const ids = creations(calls).map((entry) => entry.id)
    expect(ids.slice(0, 3)).toEqual(['document', 'spreadsheet', 'presentation'])
    expect(new Set(ids).size).toBe(ids.length)
  }
})
