import { describe, expect, test } from 'vitest'
import { isActiveHref, normalizeHref } from './href'

describe('links', () => {
  test('only web, mail, phone and anchors are active', () => {
    expect(isActiveHref('https://a.de')).toBe(true)
    expect(isActiveHref('mailto:a@b.de')).toBe(true)
    expect(isActiveHref('#kapitel')).toBe(true)
    expect(isActiveHref('javascript:alert(1)')).toBe(false)
    expect(isActiveHref('data:text/html,x')).toBe(false)
    expect(isActiveHref('  JaVaScRiPt:alert(1)')).toBe(false)
    expect(isActiveHref('//evil.example/x')).toBe(false)
    expect(isActiveHref('/wiki/pages/3')).toBe(true)
  })

  test('normalizes what a person types', () => {
    expect(normalizeHref('example.com/x')).toBe('https://example.com/x')
    expect(normalizeHref('me@example.com')).toBe('mailto:me@example.com')
    expect(normalizeHref('javascript:alert(1)')).toBeNull()
    expect(normalizeHref('   ')).toBeNull()
    expect(normalizeHref('vbscript:x')).toBeNull()
    expect(normalizeHref('data:text/html,x')).toBeNull()
  })
})
