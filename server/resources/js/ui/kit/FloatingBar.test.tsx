import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, test } from 'vitest'
import { FloatingBar } from './FloatingBar'

const rect = { left: 10, top: 10, width: 20, height: 20 }

describe('FloatingBar', () => {
  test('renders nothing while closed or without an anchor rectangle', () => {
    expect(renderToStaticMarkup(<FloatingBar open={false} rect={rect}>x</FloatingBar>)).toBe('')
    expect(renderToStaticMarkup(<FloatingBar open rect={null}>x</FloatingBar>)).toBe('')
  })
})
