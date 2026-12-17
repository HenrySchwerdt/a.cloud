import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { debounced } from './debounce'

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

test('only the last call inside the window runs', () => {
  const run = vi.fn()
  const search = debounced(run, 200)
  search.call('a')
  vi.advanceTimersByTime(100)
  search.call('ab')
  vi.advanceTimersByTime(199)
  expect(run).not.toHaveBeenCalled()
  vi.advanceTimersByTime(1)
  expect(run).toHaveBeenCalledExactlyOnceWith('ab')
})

test('a cancelled call never runs, so leaving the screen cannot replay a pending search', () => {
  const run = vi.fn()
  const search = debounced(run, 200)
  search.call('Bulk')
  search.cancel()
  vi.advanceTimersByTime(1000)
  expect(run).not.toHaveBeenCalled()
})
