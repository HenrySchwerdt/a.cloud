import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, test } from 'vitest'
import { Skeleton } from './Skeleton'

describe('Skeleton', () => {
  test('one bar is hidden from assistive technology and takes its size', () => {
    const html = renderToStaticMarkup(<Skeleton width={40} height={8} />)
    expect(html).toContain('aria-hidden="true"')
    expect(html).toContain('width:40px')
    expect(html).toContain('height:8px')
  })

  test('rows make a busy status with that many bars', () => {
    const html = renderToStaticMarkup(<Skeleton rows={4} />)
    expect(html).toContain('role="status"')
    expect(html).toContain('aria-busy="true"')
    expect(html.match(/animate-pulse/g)).toHaveLength(4)
  })
})
