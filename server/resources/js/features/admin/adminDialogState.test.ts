import { describe, expect, test } from 'vitest'
import { noUserDialog, quotaToBytes, quotaToGb, reduceUserDialog } from './adminDialogState'

describe('quota conversion', () => {
  test('converts gigabytes to bytes and back', () => {
    expect(quotaToBytes('5')).toBe(5 * 1000 ** 3)
    expect(quotaToBytes('1,5')).toBe(Math.round(1.5 * 1000 ** 3))
    expect(quotaToGb(5 * 1000 ** 3)).toBe('5')
    expect(quotaToGb(null)).toBe('')
  })

  test('empty or invalid values mean unlimited', () => {
    expect(quotaToBytes('')).toBeNull()
    expect(quotaToBytes('abc')).toBeNull()
    expect(quotaToBytes('-3')).toBeNull()
    expect(quotaToBytes(undefined)).toBeNull()
  })
})

describe('reduceUserDialog', () => {
  test('opens and closes', () => {
    expect(reduceUserDialog(noUserDialog, { type: 'open', dialog: { kind: 'create' } }).kind).toBe('create')
    expect(reduceUserDialog({ kind: 'create' }, { type: 'close' })).toBe(noUserDialog)
    expect(reduceUserDialog(noUserDialog, { type: 'close' })).toBe(noUserDialog)
  })
})
