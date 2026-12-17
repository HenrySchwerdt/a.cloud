import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, test } from 'vitest'
import { SearchIcon } from 'lucide-react'
import { Empty } from './Empty'

describe('Empty', () => {
  test('a title, an optional icon, body and action', () => {
    const html = renderToStaticMarkup(<Empty icon={SearchIcon} title="Nothing" body="Try again" action={<button>Go</button>} role="status" />)
    expect(html).toContain('<h2')
    expect(html).toContain('Nothing')
    expect(html).toContain('Try again')
    expect(html).toContain('<svg')
    expect(html).toContain('role="status"')
    expect(html).toContain('Go')
  })

  test('the note layout has no icon and takes children as its text', () => {
    const html = renderToStaticMarkup(<Empty layout="note" title="None yet">Add one</Empty>)
    expect(html).not.toContain('<svg')
    expect(html).toContain('border-dashed')
    expect(html).toContain('Add one')
  })
})
