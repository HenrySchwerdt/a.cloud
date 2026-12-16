import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { later } from './timers'
import { Toast } from './Toast'

describe('Toast', () => {
  test('renders nothing while closed', () => {
    expect(renderToStaticMarkup(<Toast open={false} message="Saved" onClose={() => undefined} />)).toBe('')
  })

  test('an open toast is a polite status with its message', () => {
    const html = renderToStaticMarkup(<Toast open message="Saved" onClose={() => undefined} />)
    expect(html).toContain('role="status"')
    expect(html).toContain('aria-live="polite"')
    expect(html).toContain('Saved')
    expect(html).toContain('bg-foreground')
  })

  test('the error tone is destructive', () => {
    const html = renderToStaticMarkup(<Toast open tone="error" message="Failed" onClose={() => undefined} />)
    expect(html).toContain('bg-destructive')
    expect(html).not.toContain('bg-foreground')
  })

  test('an action is a button with its label', () => {
    const html = renderToStaticMarkup(<Toast open message="Deleted" action={{ label: 'Undo', run: () => undefined }} onClose={() => undefined} />)
    expect(html).toMatch(/<button[^>]*>.*Undo/)
  })
})

describe('later, which useAutoClose schedules with', () => {
  afterEach(() => vi.useRealTimers())

  test('runs after the delay and not before', () => {
    vi.useFakeTimers()
    const run = vi.fn()
    later(run, 6000)
    vi.advanceTimersByTime(5999)
    expect(run).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(run).toHaveBeenCalledOnce()
  })

  test('the returned cancel stops it', () => {
    vi.useFakeTimers()
    const run = vi.fn()
    later(run, 1000)()
    vi.advanceTimersByTime(2000)
    expect(run).not.toHaveBeenCalled()
  })
})
