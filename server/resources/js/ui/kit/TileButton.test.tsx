import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, test } from 'vitest'
import { TileButton } from './TileButton'

describe('TileButton', () => {
  test('is a plain button with a divider border, outlined switches to the input border', () => {
    expect(renderToStaticMarkup(<TileButton onClick={() => undefined}>Doc</TileButton>)).toMatch(/<button type="button"[^>]*border-border/)
    expect(renderToStaticMarkup(<TileButton outlined onClick={() => undefined}>Doc</TileButton>)).toContain('border-input')
  })
})
