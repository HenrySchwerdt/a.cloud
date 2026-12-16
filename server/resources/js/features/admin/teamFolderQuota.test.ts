import { describe, expect, test } from 'vitest'
import { bytesFromGigabytes, gigabytesFromBytes } from './teamFolderQuota'

describe('team folder quota', () => {
  test('an empty or invalid field means no limit', () => {
    expect(bytesFromGigabytes('')).toBeNull()
    expect(bytesFromGigabytes('abc')).toBeNull()
    expect(bytesFromGigabytes('-1')).toBeNull()
  })

  test('gigabytes convert to bytes and back', () => {
    expect(bytesFromGigabytes('2')).toBe(2 * 1000 ** 3)
    expect(gigabytesFromBytes(1.5 * 1000 ** 3)).toBe('1.5')
    expect(gigabytesFromBytes(null)).toBe('')
  })
})
