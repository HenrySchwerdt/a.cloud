import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, test } from 'vitest'
import { FilterChip } from './FilterChip'

describe('FilterChip', () => {
  test('has the control height, taller for coarse pointers, so it lines up with fields', () => {
    const html = renderToStaticMarkup(<FilterChip label="Role" value={null} entries={[]} onClear={() => undefined} />)
    expect(html).toContain('h-control')
    expect(html).toContain('pointer-coarse:h-11')
    expect(html).not.toContain('h-dense')
  })

  test('an active filter shows its value and a clear button', () => {
    const html = renderToStaticMarkup(<FilterChip label="Role" value="Admin" entries={[]} onClear={() => undefined} />)
    expect(html).toContain('Admin')
    expect(html).toContain('aria-label="Role"')
  })
})
