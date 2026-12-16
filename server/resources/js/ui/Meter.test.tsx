import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, test } from 'vitest'
import { Meter } from './Meter'

describe('Meter', () => {
  test('is a labelled progressbar from 0 to 100', () => {
    const html = renderToStaticMarkup(<Meter value={42.4} label="Storage" />)
    expect(html).toContain('role="progressbar"')
    expect(html).toContain('aria-label="Storage"')
    expect(html).toContain('aria-valuemin="0"')
    expect(html).toContain('aria-valuemax="100"')
    expect(html).toContain('aria-valuenow="42"')
  })

  test('the bar width is the value in percent', () => {
    expect(renderToStaticMarkup(<Meter value={75} label="Storage" />)).toContain('width:75%')
  })
})
