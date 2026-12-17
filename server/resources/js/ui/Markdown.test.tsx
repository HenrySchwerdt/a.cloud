import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, test } from 'vitest'
import { Markdown } from './Markdown'

const render = (text: string) => renderToStaticMarkup(<Markdown text={text} />)

describe('Markdown', () => {
  test('renders headings, emphasis and lists', () => {
    const html = render('# Title\n\nsome **bold** text\n\n- one\n- two')
    expect(html).toContain('<h1')
    expect(html).toContain('<strong>bold</strong>')
    expect(html.match(/<li>/g)).toHaveLength(2)
  })

  test('shows raw html as text instead of running it', () => {
    const html = render('<script>alert(1)</script><img src=x onerror=alert(1)>')
    expect(html).not.toContain('<script')
    expect(html).not.toContain('<img')
  })

  test('links open safely and javascript links are dropped', () => {
    const safe = render('[site](https://example.com)')
    expect(safe).toContain('rel="noopener noreferrer"')
    expect(safe).toContain('target="_blank"')
    expect(render('[bad](javascript:alert(1))')).not.toContain('javascript:')
  })

  test('images are not loaded', () => {
    expect(render('![a cat](https://example.com/cat.png)')).not.toContain('<img')
  })
})
