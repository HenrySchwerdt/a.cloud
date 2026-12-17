import type { Plugin } from 'vite'

const SONNER_ENTRY = /node_modules[\\/]sonner[\\/]dist[\\/]index\.mjs$/
const INJECTION = "if (!code || typeof document == 'undefined') return"

export function withoutSonnerInjection(code: string, id: string): string | null {
  if (!SONNER_ENTRY.test(id)) return null
  if (!code.includes(INJECTION)) throw new Error('sonner no longer injects its stylesheet the expected way: update scripts/sonnerStylesheet.ts')
  return code.replace(INJECTION, 'return')
}

export function sonnerStylesheet(): Plugin {
  return {
    name: 'acloud:sonner-stylesheet',
    enforce: 'pre',
    transform(code, id) {
      const result = withoutSonnerInjection(code, id)
      return result === null ? null : { code: result, map: null }
    },
  }
}
