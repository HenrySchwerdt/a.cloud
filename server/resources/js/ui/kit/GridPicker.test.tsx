import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, test } from 'vitest'
import { GridPicker } from './GridPicker'

describe('GridPicker', () => {
  test('draws rows times columns cells, each labelled by the caption', () => {
    const html = renderToStaticMarkup(<GridPicker rows={3} columns={4} caption={(r, c) => `${r} x ${c}`} onPick={() => undefined} />)
    expect(html.match(/role="gridcell"/g)).toHaveLength(12)
    expect(html).toContain('aria-label="3 x 4"')
    expect(html).not.toContain('Mui')
  })
})
