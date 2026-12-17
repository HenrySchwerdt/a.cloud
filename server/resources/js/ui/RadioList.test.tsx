import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, test } from 'vitest'
import { RadioList } from './RadioList'

const options = [
  { id: 'all', label: 'All events', hint: 'Every occurrence' },
  { id: 'this', label: 'This event' },
] as const

describe('RadioList', () => {
  test('is a labelled radio group with one radio per option', () => {
    const html = renderToStaticMarkup(<RadioList label="Scope" value="all" options={options} onChange={() => undefined} />)
    expect(html).toContain('role="radiogroup"')
    expect(html).toContain('aria-label="Scope"')
    expect(html.match(/role="radio"/g)).toHaveLength(2)
  })

  test('exactly the chosen option is checked', () => {
    const html = renderToStaticMarkup(<RadioList label="Scope" value="this" options={options} onChange={() => undefined} />)
    expect(html.match(/aria-checked="true"/g)).toHaveLength(1)
    expect(html).toMatch(/value="this"[^>]*aria-checked="true"|aria-checked="true"[^>]*value="this"/)
  })

  test('a hint is shown only for options that have one', () => {
    const html = renderToStaticMarkup(<RadioList label="Scope" value="all" options={options} onChange={() => undefined} />)
    expect(html).toContain('Every occurrence')
    expect(html.match(/text-muted-foreground/g)).toHaveLength(1)
  })

  test('a disabled option disables its radio', () => {
    const html = renderToStaticMarkup(<RadioList label="Scope" value="all" options={[{ id: 'all', label: 'All' }, { id: 'x', label: 'X', disabled: true }]} onChange={() => undefined} />)
    expect(html.match(/data-disabled=""/g)?.length).toBeGreaterThan(0)
    expect(html).toMatch(/value="x"[^>]*disabled|disabled[^>]*value="x"/)
  })
})
