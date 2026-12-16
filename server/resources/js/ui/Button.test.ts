import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { ThemeProvider } from '@mui/material/styles'
import { describe, expect, test } from 'vitest'
import { Button, IconLink } from './Button'
import { isRouterHref } from './linkTarget'
import { theme } from './theme'
import { DownloadIcon } from 'lucide-react'

const render = (node: ReturnType<typeof createElement>) => renderToStaticMarkup(createElement(ThemeProvider, { theme }, node))

describe('isRouterHref', () => {
  test('internal paths are router visits', () => {
    expect(isRouterHref('/files')).toBe(true)
    expect(isRouterHref('/files', { target: '_self' })).toBe(true)
    expect(isRouterHref('/wiki/pages/3?x=1#top')).toBe(true)
  })

  test('downloads, other targets, other origins and protocol-relative urls stay plain links', () => {
    expect(isRouterHref('/files/1/download', { download: true })).toBe(false)
    expect(isRouterHref('/files', { target: '_blank' })).toBe(false)
    expect(isRouterHref('https://example.org/a')).toBe(false)
    expect(isRouterHref('//example.org/a')).toBe(false)
    expect(isRouterHref('mailto:a@example.org')).toBe(false)
  })
})

describe('plain links', () => {
  test('a download button keeps the download attribute', () => {
    const html = render(createElement(Button, { href: '/files/1/download', download: true }, 'Save'))
    expect(html).toContain('href="/files/1/download"')
    expect(html).toContain('download=""')
  })

  test('a blank target opens safely', () => {
    const html = render(createElement(Button, { href: '/docs', target: '_blank' }, 'Docs'))
    expect(html).toContain('target="_blank"')
    expect(html).toContain('rel="noopener noreferrer"')
  })

  test('another origin is a plain anchor', () => {
    const html = render(createElement(Button, { href: 'https://example.org/a' }, 'Out'))
    expect(html).toContain('<a ')
    expect(html).toContain('href="https://example.org/a"')
  })

  test('an icon link for a download keeps the download attribute', () => {
    const html = render(createElement(IconLink, { href: '/files/1/download', icon: DownloadIcon, label: 'Download', download: true }))
    expect(html).toContain('download=""')
    expect(html).toContain('aria-label="Download"')
  })
})
