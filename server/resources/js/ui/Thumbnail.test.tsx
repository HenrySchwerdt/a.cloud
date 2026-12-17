import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, test } from 'vitest'
import { Thumbnail } from './Thumbnail'

describe('Thumbnail', () => {
  test('is a decorative, inset-bordered image that is dimmed in dark mode so white pages do not flash', () => {
    const html = renderToStaticMarkup(<Thumbnail src="/files/1/thumbnail" loading="lazy" />)
    expect(html).toContain('alt=""')
    expect(html).toContain('ring-border')
    expect(html).toContain('dark:brightness-80')
    expect(html).toContain('src="/files/1/thumbnail"')
  })
})
