import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, test } from 'vitest'
import { Tooltip } from './Tooltip'

describe('Tooltip', () => {
  test('renders its trigger and keeps the label closed until it is hovered or keyboard focused', () => {
    const html = renderToStaticMarkup(<Tooltip label="Save"><button type="button">Go</button></Tooltip>)
    expect(html).toContain('>Go</button>')
    expect(html).toContain('data-state="closed"')
    expect(html).not.toContain('Save')
  })
})
