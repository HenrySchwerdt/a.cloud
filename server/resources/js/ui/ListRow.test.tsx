import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, test } from 'vitest'
import { ListRow, RowList } from './ListRow'

describe('RowList', () => {
  test('is a single shrinkable column, so a long line cannot widen its container', () => {
    const html = renderToStaticMarkup(
      <RowList label="Sessions">
        <ListRow title="A very long user agent string" description="127.0.0.1" />
      </RowList>,
    )
    expect(html).toContain('aria-label="Sessions"')
    expect(html).toContain('min-w-0')
    expect(html).toContain('grid-cols-1')
    expect(html).toContain('truncate')
  })
})
