import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, test } from 'vitest'
import { InboxIcon } from 'lucide-react'
import { EmptyHint } from './EmptyHint'

describe('EmptyHint', () => {
  test('shows the title as a heading with an icon', () => {
    const html = renderToStaticMarkup(<EmptyHint icon={InboxIcon} title="Nothing here" />)
    expect(html).toMatch(/<h2[^>]*>Nothing here<\/h2>/)
    expect(html).toContain('<svg')
    expect(html).not.toContain('<p ')
  })

  test('body and action appear only when given', () => {
    const html = renderToStaticMarkup(<EmptyHint icon={InboxIcon} title="Nothing here" body="Add a contact" action={<button type="button">Add</button>} />)
    expect(html).toContain('Add a contact')
    expect(html).toContain('<button type="button">Add</button>')
  })

  test('carries the role it is given', () => {
    expect(renderToStaticMarkup(<EmptyHint icon={InboxIcon} title="Oops" role="alert" />)).toContain('role="alert"')
  })
})
