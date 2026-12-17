import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, test } from 'vitest'
import { Combobox } from './Combobox'

const options = [{ value: 'a', label: 'Alpha', text: 'Alpha' }, { value: 'b', label: 'Beta', text: 'Beta' }]

describe('Combobox', () => {
  test('shows the text of the chosen option in a combobox input and keeps the list closed', () => {
    const html = renderToStaticMarkup(<Combobox label="Font" value="b" options={options} onChange={() => undefined} />)
    expect(html).toContain('role="combobox"')
    expect(html).toContain('aria-expanded="false"')
    expect(html).toContain('value="Beta"')
    expect(html).not.toContain('role="listbox"')
  })
})
