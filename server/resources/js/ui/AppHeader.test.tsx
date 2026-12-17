import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, test } from 'vitest'
import { AppHeader } from './AppHeader'

describe('AppHeader', () => {
  test('is a toolbar-height header with the title as the page heading and the actions at the end', () => {
    const html = renderToStaticMarkup(<AppHeader title="Week 12" actions={<button>Go</button>} />)
    expect(html).toContain('<header')
    expect(html).toContain('h-toolbar')
    expect(html).toMatch(/<h1[^>]*>Week 12<\/h1>/)
    expect(html).toContain('ml-auto')
  })

  test('a room header uses a second-level heading, can be sticky and announces changes when live', () => {
    const html = renderToStaticMarkup(<AppHeader title="General" heading="h2" sticky live />)
    expect(html).toContain('<h2')
    expect(html).toContain('sticky')
    expect(html).toContain('aria-live="polite"')
    expect(html).not.toContain('ml-auto')
  })
})
