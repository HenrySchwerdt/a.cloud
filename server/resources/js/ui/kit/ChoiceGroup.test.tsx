import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, test } from 'vitest'
import { ChoiceGroup } from './ChoiceGroup'

const options = [{ id: 'a', label: 'Alpha' }, { id: 'b', label: 'Beta', disabled: true }]

describe('ChoiceGroup', () => {
  test('is a labelled group with one item per option and the value on', () => {
    const html = renderToStaticMarkup(<ChoiceGroup label="Mode" value="a" options={options} onChange={() => undefined} />)
    expect(html).toContain('aria-label="Mode"')
    expect(html).toContain('Alpha')
    expect(html).toContain('Beta')
    expect(html.match(/data-state="on"/g)).toHaveLength(1)
    expect(html).not.toContain('Mui')
  })
})
