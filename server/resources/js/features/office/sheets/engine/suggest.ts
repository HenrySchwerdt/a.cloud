import { CATALOG, findFunction, nameIn, type FunctionInfo } from './catalog'
import { tokenize } from './formula'
import type { Locale } from './formula'

export type Suggestion = { info: FunctionInfo; name: string }
export type SuggestResult = { prefix: string; start: number; items: readonly Suggestion[] }

const MAX_ITEMS = 8
const BEFORE_NAME = /[=(,;+\-*/^&<>:%\s]$/

export function suggest(text: string, caret: number, locale: Locale): SuggestResult | null {
  if (!text.startsWith('=')) return null
  const before = text.slice(0, caret)
  const match = /[A-Za-z_][A-Za-z_0-9.]*$/.exec(before)
  if (!match) return null
  const start = caret - match[0].length
  if (start > 0 && !BEFORE_NAME.test(text.slice(0, start))) return null
  const prefix = match[0].toUpperCase()
  if (/^[A-Z]{1,3}\d+$/.test(prefix)) return null
  const items: Suggestion[] = []
  for (const info of CATALOG) {
    if (info.en.startsWith(prefix) || info.de.startsWith(prefix)) items.push({ info, name: nameIn(info, locale) })
  }
  items.sort((a, b) => Number(!a.name.startsWith(prefix)) - Number(!b.name.startsWith(prefix)) || a.name.length - b.name.length || a.name.localeCompare(b.name))
  const first = items[0]
  if (!first || (items.length === 1 && first.name === prefix)) return null
  return { prefix, start, items: items.slice(0, MAX_ITEMS) }
}

export function acceptSuggestion(text: string, result: SuggestResult, index: number, caret: number, locale: Locale): { text: string; caret: number } {
  const item = result.items[index]
  if (!item) return { text, caret }
  const name = nameIn(item.info, locale)
  const hasParen = text[caret] === '('
  const insert = hasParen ? name : `${name}(`
  const next = text.slice(0, result.start) + insert + text.slice(caret)
  return { text: next, caret: result.start + name.length + 1 }
}

export type Signature = { info: FunctionInfo; argument: number }

export function signatureAt(text: string, caret: number): Signature | null {
  if (!text.startsWith('=')) return null
  const tokens = tokenize(text.slice(0, caret))
  const stack: { name: string; argument: number }[] = []
  tokens.forEach((token, index) => {
    if (token.text === '(') {
      const previous = tokens[index - 1]
      stack.push({ name: previous?.kind === 'func' ? previous.text : '', argument: 0 })
    } else if (token.text === ')') stack.pop()
    else if ((token.text === ',' || token.text === ';') && stack.length) {
      const top = stack[stack.length - 1]
      if (top) top.argument += 1
    }
  })
  for (let i = stack.length - 1; i >= 0; i--) {
    const frame = stack[i]
    const info = frame ? findFunction(frame.name) : null
    if (frame && info) return { info, argument: frame.argument }
  }
  return null
}
