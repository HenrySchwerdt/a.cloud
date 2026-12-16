import { describe, expect, test } from 'vitest'
import { countText } from './stats'

describe('countText', () => {
  test('counts words, characters and characters without spaces', () => {
    expect(countText('Das ist ein Test.')).toEqual({ words: 4, characters: 17, charactersWithoutSpaces: 14 })
  })

  test('counts words in other scripts and ignores line breaks', () => {
    expect(countText('Привет мир\nПока').words).toBe(3)
    expect(countText('a\nb').characters).toBe(2)
  })

  test('counts nothing in an empty text', () => {
    expect(countText('')).toEqual({ words: 0, characters: 0, charactersWithoutSpaces: 0 })
  })
})
