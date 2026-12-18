import { describe, expect, test } from 'vitest'
import { encodeReaction, parseReaction } from './liveSnapshot'
import { formatCallDuration } from './useCallTimer'

describe('liveSnapshot reactions and call duration', () => {
  test('round-trips a live reaction payload cleanly', () => {
    const encoded = encodeReaction({ id: 'r1', name: 'Ada', emoji: '🎉', at: 1700000000000 })
    expect(parseReaction(encoded, 'Ada')).toEqual({ id: 'r1', name: 'Ada', emoji: '🎉', at: 1700000000000 })
  })

  test('rejects malformed or empty reaction payloads', () => {
    expect(parseReaction(new TextEncoder().encode('{bad json'), 'Ada')).toBeNull()
    expect(parseReaction(new TextEncoder().encode(JSON.stringify({ id: 'r1', emoji: '   ', at: 1 })), 'Ada')).toBeNull()
    expect(parseReaction(new TextEncoder().encode(JSON.stringify({ id: 12, emoji: '👍', at: 1 })), 'Ada')).toBeNull()
  })

  test('formats seconds into MM:SS and H:MM:SS', () => {
    expect(formatCallDuration(0)).toBe('00:00')
    expect(formatCallDuration(65)).toBe('01:05')
    expect(formatCallDuration(3661)).toBe('1:01:01')
  })
})
