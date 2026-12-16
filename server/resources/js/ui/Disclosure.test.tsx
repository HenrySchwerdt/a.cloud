import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, test } from 'vitest'
import { Disclosure } from './Disclosure'

describe('Disclosure', () => {
  test('starts collapsed: a toggle with its title and no content', () => {
    const html = renderToStaticMarkup(
      <Disclosure title="More options">
        <p>Hidden body</p>
      </Disclosure>,
    )
    expect(html).toContain('More options')
    expect(html).toContain('aria-expanded="false"')
    expect(html).not.toContain('Hidden body')
  })
})
