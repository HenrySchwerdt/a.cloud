import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { describe, expect, test } from 'vitest'
import { withoutSonnerInjection } from '../../../../scripts/sonnerStylesheet'

const entry = createRequire(import.meta.url).resolve('sonner').replace(/index\.js$/, 'index.mjs')

describe('sonner stylesheet', () => {
  test('the installed sonner no longer injects an inline stylesheet', () => {
    const result = withoutSonnerInjection(readFileSync(entry, 'utf8'), entry)
    expect(result).not.toBeNull()
    expect(result).not.toContain("if (!code || typeof document == 'undefined') return")
  })

  test('other modules are left alone', () => {
    expect(withoutSonnerInjection('anything', '/app/resources/js/app.tsx')).toBeNull()
  })

  test('an unexpected sonner build fails loudly', () => {
    expect(() => withoutSonnerInjection('nothing here', entry)).toThrow(/sonnerStylesheet/)
  })
})
