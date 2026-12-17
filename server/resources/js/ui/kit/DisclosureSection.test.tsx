import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, test } from 'vitest'
import { DisclosureSection } from './DisclosureSection'

describe('DisclosureSection', () => {
  test('starts expanded with its title, toggle, actions and content', () => {
    const html = renderToStaticMarkup(<DisclosureSection title="Details" actions={<span>Add</span>}><p>Body</p></DisclosureSection>)
    expect(html).toContain('<h2')
    expect(html).toContain('aria-expanded="true"')
    expect(html).toContain('Add')
    expect(html).toContain('Body')
  })
})
