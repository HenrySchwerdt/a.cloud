import { describe, expect, test } from 'vitest'
import { parseTsv, toTsv } from './clipboardText'

describe('tsv', () => {
  test('quoted cells with tabs, quotes and newlines survive a round trip', () => {
    const rows = [['a', 'b\tc', 'd"e'], ['x\ny', '', '1,5']]
    expect(parseTsv(toTsv(rows))).toEqual(rows)
  })
  test('trailing newline does not add a row', () => {
    expect(parseTsv('1\t2\n3\t4\n')).toEqual([['1', '2'], ['3', '4']])
  })
  test('windows line endings', () => {
    expect(parseTsv('a\r\nb')).toEqual([['a'], ['b']])
  })
})
