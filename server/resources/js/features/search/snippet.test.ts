import { expect, test } from 'vitest'
import { pieces } from './snippet'

test('marks count characters, not bytes, and unmarked text stays in between', () => {
  expect(pieces('Größe der Übersicht', [[0, 5], [10, 14]])).toEqual([
    { text: 'Größe', marked: true },
    { text: ' der ', marked: false },
    { text: 'Über', marked: true },
    { text: 'sicht', marked: false },
  ])
})

test('overlapping and empty marks are ignored', () => {
  expect(pieces('abcdef', [[1, 3], [2, 4], [5, 5]])).toEqual([
    { text: 'a', marked: false },
    { text: 'bc', marked: true },
    { text: 'def', marked: false },
  ])
})
