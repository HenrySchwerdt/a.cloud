import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { describe, expect, test } from 'vitest'
import { nonceSonnerStyle } from '../../../../scripts/sonnerNonce'

const entry = createRequire(import.meta.url).resolve('sonner').replace(/index\.js$/, 'index.mjs')

const transform = (code: string, id: string) => {
  const result = nonceSonnerStyle(code, id)
  return result === null ? null : { code: result }
}

describe('sonner stylesheet nonce', () => {
  test('the installed sonner injects its stylesheet with the page nonce', () => {
    const result = transform(readFileSync(entry, 'utf8'), entry)
    expect(result?.code).toContain("setAttribute('nonce', nonce)")
    expect(result?.code).toContain('meta[name="csp-nonce"]')
  })

  test('other modules are left alone', () => {
    expect(transform('style.type = "x"', '/app/resources/js/app.tsx')).toBeNull()
  })

  test('an unexpected sonner build fails loudly', () => {
    expect(() => transform('nothing here', entry)).toThrow(/sonnerNonce/)
  })
})
