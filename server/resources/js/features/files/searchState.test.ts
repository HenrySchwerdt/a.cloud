import { describe, expect, test } from 'vitest'
import { initialSearch, searchReducer } from './searchState'

describe('searchReducer', () => {
  test('typing opens the list and resets the highlight', () => {
    const next = searchReducer({ ...initialSearch, active: 2 }, { type: 'type', value: 'ab' })
    expect(next).toEqual({ typed: 'ab', open: true, active: -1 })
  })

  test('stepping wraps through the options and the input', () => {
    let state = searchReducer(initialSearch, { type: 'open' })
    state = searchReducer(state, { type: 'step', delta: 1, count: 2 })
    expect(state.active).toBe(0)
    state = searchReducer(state, { type: 'step', delta: 1, count: 2 })
    state = searchReducer(state, { type: 'step', delta: 1, count: 2 })
    expect(state.active).toBe(-1)
    expect(searchReducer(state, { type: 'step', delta: -1, count: 2 }).active).toBe(1)
  })

  test('stepping without results does nothing and close resets', () => {
    expect(searchReducer(initialSearch, { type: 'step', delta: 1, count: 0 })).toBe(initialSearch)
    const open = searchReducer(initialSearch, { type: 'type', value: 'x' })
    expect(searchReducer(open, { type: 'close' }).open).toBe(false)
  })
})
