import { describe, expect, test } from 'vitest'
import { BLANK_STYLE, mergeStyle, styleKey } from './styles'

describe('styles', () => {
  test('keys differ when nested values differ and ignore key order', () => {
    const bold = mergeStyle(BLANK_STYLE, { font: { bold: true } })
    const italic = mergeStyle(BLANK_STYLE, { font: { italic: true } })
    expect(styleKey(bold)).not.toBe(styleKey(italic))
    expect(styleKey({ ...bold, font: { bold: true } })).toBe(styleKey(bold))
    expect(styleKey({ fill: null, font: null, align: null, border: null, numFmt: null })).toBe(styleKey(BLANK_STYLE))
  })
  test('patches merge and null removes', () => {
    const style = mergeStyle(mergeStyle(BLANK_STYLE, { font: { bold: true, size: 12 } }), { font: { bold: null }, fill: '#ffff00' })
    expect(style.font).toEqual({ size: 12 })
    expect(style.fill).toBe('#ffff00')
  })
})
