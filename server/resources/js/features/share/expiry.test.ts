import { describe, expect, test } from 'vitest'
import { dateInputValue, expiryFromInput } from './expiry'

describe('expiry', () => {
  test('round trips a date to the end of that day', () => {
    const time = expiryFromInput('2027-03-09')
    expect(time).not.toBeNull()
    expect(dateInputValue(time)).toBe('2027-03-09')
  })

  test('empty or invalid input clears the expiry', () => {
    expect(expiryFromInput('')).toBeNull()
    expect(expiryFromInput('9.3.2027')).toBeNull()
    expect(dateInputValue(null)).toBe('')
  })
})
