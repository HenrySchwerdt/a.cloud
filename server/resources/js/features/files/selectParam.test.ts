import { describe, expect, it } from 'vitest'
import { selectParam } from './selectParam'

describe('selectParam', () => {
  it('reads the entry id of a search hit from the url', () => {
    expect(selectParam('/files/folders/4?select=17')).toBe(17)
    expect(selectParam('/files/folders/4?sort=name&select=9&after=x')).toBe(9)
  })

  it('ignores a missing or damaged value', () => {
    expect(selectParam('/files/folders/4')).toBeNull()
    expect(selectParam('/files/folders/4?select=abc')).toBeNull()
    expect(selectParam('/files/folders/4?select=-1')).toBeNull()
    expect(selectParam('/files/folders/4?select=')).toBeNull()
  })
})
