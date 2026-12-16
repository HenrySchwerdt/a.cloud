import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, test } from 'vitest'
import { RowCheck } from './RowCheck'

const noop = () => undefined

describe('RowCheck', () => {
  test('is a labelled checkbox reflecting its state', () => {
    const on = renderToStaticMarkup(<RowCheck checked onChange={noop} label="Select row" />)
    expect(on).toContain('role="checkbox"')
    expect(on).toContain('aria-label="Select row"')
    expect(on).toContain('aria-checked="true"')
    expect(renderToStaticMarkup(<RowCheck checked={false} onChange={noop} label="Select row" />)).toContain('aria-checked="false"')
  })

  test('indeterminate is mixed and shows a dash', () => {
    const html = renderToStaticMarkup(<RowCheck checked="indeterminate" onChange={noop} label="Select all" />)
    expect(html).toContain('aria-checked="mixed"')
    expect(html).toContain('lucide-minus')
  })
})
