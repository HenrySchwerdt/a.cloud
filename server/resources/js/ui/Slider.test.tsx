import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, test } from 'vitest'
import { Slider } from './Slider'

describe('Slider', () => {
  test('the thumb is a labelled slider with the value and bounds', () => {
    const html = renderToStaticMarkup(<Slider value={30} min={10} max={60} step={5} label="Duration" onChange={() => undefined} />)
    expect(html).toContain('role="slider"')
    expect(html).toContain('aria-label="Duration"')
    expect(html).toContain('right:60%')
    expect(html).toContain('aria-valuemin="10"')
    expect(html).toContain('aria-valuemax="60"')
  })
})
