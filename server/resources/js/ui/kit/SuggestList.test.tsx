import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, test } from 'vitest'
import { SuggestList } from './SuggestList'

describe('SuggestList', () => {
  test('renders nothing while closed or without an anchor rectangle', () => {
    const props = { label: 'Mentions', items: [], active: 0, emptyText: 'None', onPick: () => undefined }
    expect(renderToStaticMarkup(<SuggestList {...props} open={false} rect={{ left: 0, top: 0, width: 1, height: 1 }} />)).toBe('')
    expect(renderToStaticMarkup(<SuggestList {...props} open rect={null} />)).toBe('')
  })
})
