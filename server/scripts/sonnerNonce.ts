import type { Plugin } from 'vite'

const SONNER_ENTRY = /node_modules[\\/]sonner[\\/]dist[\\/]index\.mjs$/
const INSERT = "style.type = 'text/css'"
const NONCED = `${INSERT}\n  const nonce = document.querySelector('meta[name="csp-nonce"]')?.content\n  if (nonce) style.setAttribute('nonce', nonce)`

export function nonceSonnerStyle(code: string, id: string): string | null {
  if (!SONNER_ENTRY.test(id)) return null
  if (!code.includes(INSERT)) throw new Error('sonner no longer injects its stylesheet the expected way: update scripts/sonnerNonce.ts')
  return code.replace(INSERT, NONCED)
}

export function sonnerNonce(): Plugin {
  return {
    name: 'acloud:sonner-nonce',
    enforce: 'pre',
    transform(code, id) {
      const result = nonceSonnerStyle(code, id)
      return result === null ? null : { code: result, map: null }
    },
  }
}
