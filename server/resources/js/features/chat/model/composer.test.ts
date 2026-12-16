import { describe, expect, test } from 'vitest'
import { TYPING_INTERVAL_MS, canSubmit, keyAction, shouldPing, wrapIndex } from './composer'

const key = (name: string, shiftKey = false, isComposing = false) => ({ key: name, shiftKey, isComposing })

describe('composer keys', () => {
  test('Enter sends and Shift+Enter keeps the newline', () => {
    expect(keyAction(key('Enter'), false)).toBe('send')
    expect(keyAction(key('Enter', true), false)).toBe('newline')
  })

  test('Enter while an input method is composing does nothing', () => {
    expect(keyAction(key('Enter', false, true), false)).toBeNull()
  })

  test('with suggestions open Enter and Tab pick, arrows move and Escape closes', () => {
    expect(keyAction(key('Enter'), true)).toBe('pick')
    expect(keyAction(key('Tab'), true)).toBe('pick')
    expect(keyAction(key('ArrowDown'), true)).toBe('next')
    expect(keyAction(key('ArrowUp'), true)).toBe('previous')
    expect(keyAction(key('Escape'), true)).toBe('close')
    expect(keyAction(key('Escape'), false)).toBe('cancel')
  })

  test('typing pings are throttled to one per interval', () => {
    expect(shouldPing(null, 10)).toBe(true)
    expect(shouldPing(1000, 1000 + TYPING_INTERVAL_MS - 1)).toBe(false)
    expect(shouldPing(1000, 1000 + TYPING_INTERVAL_MS)).toBe(true)
  })

  test('an empty message without attachment cannot be sent, an attachment alone can', () => {
    expect(canSubmit('  ', null, false)).toBe(false)
    expect(canSubmit('', 'media1', false)).toBe(true)
    expect(canSubmit('hi', null, true)).toBe(false)
  })

  test('the suggestion index wraps around', () => {
    expect(wrapIndex(0, -1, 3)).toBe(2)
    expect(wrapIndex(2, 1, 3)).toBe(0)
    expect(wrapIndex(0, 1, 0)).toBe(0)
  })
})
