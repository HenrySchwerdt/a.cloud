import { FUNCTION_PAIRS } from './functionNames'
import { columnIndex, columnLabel, MAX_COLUMNS, MAX_ROWS } from './addr'

export type Locale = 'de' | 'en'
export type TokenKind = 'string' | 'ref' | 'number' | 'func' | 'name' | 'op' | 'space'
export type Token = { kind: TokenKind; text: string; start: number; end: number }

const EN_TO_DE = new Map(FUNCTION_PAIRS.map(([en, de]) => [en, de]))
const DE_TO_EN = new Map(FUNCTION_PAIRS.map(([en, de]) => [de, en]))
const SHEET = String.raw`(?:'(?:[^']|'')+'|[A-Za-z_][A-Za-z_0-9.]*)!`
const CELLREF = String.raw`\$?[A-Za-z]{1,3}\$?\d+`
const REF_SOURCE = String.raw`(?:${SHEET})?(?:${CELLREF}(?::${CELLREF})?|\$?[A-Za-z]{1,3}:\$?[A-Za-z]{1,3}(?![A-Za-z0-9_(])|\$?\d+:\$?\d+(?![\d.]))(?![A-Za-z0-9_(])`
const patterns = (number: RegExp): readonly [TokenKind, RegExp][] => [
  ['space', /\s+/y],
  ['string', /"(?:[^"]|"")*"?/y],
  ['ref', new RegExp(REF_SOURCE, 'y')],
  ['number', number],
  ['func', /[A-Za-z_][A-Za-z_0-9.]*(?=\s*\()/y],
  ['name', /[A-Za-z_À-ɏ][A-Za-z_0-9.À-ɏ]*/y],
  ['op', /<>|<=|>=|[\s\S]/y],
]
const LOCAL_PATTERNS = patterns(/(?:\d+(?:[.,]\d+)?|\.\d+)(?:[eE][+-]?\d+)?/y)
const CANONICAL_PATTERNS = patterns(/(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?/y)

export function tokenize(text: string, canonical = false): Token[] {
  const PATTERNS = canonical ? CANONICAL_PATTERNS : LOCAL_PATTERNS
  const tokens: Token[] = []
  let at = 0
  while (at < text.length) {
    let matched = false
    for (const [kind, pattern] of PATTERNS) {
      pattern.lastIndex = at
      const match = pattern.exec(text)
      if (!match || match[0] === '') continue
      tokens.push({ kind, text: match[0], start: at, end: at + match[0].length })
      at += match[0].length
      matched = true
      break
    }
    if (!matched) at += 1
  }
  return tokens
}

export function toCanonical(formula: string, locale: Locale): string {
  const tokens = tokenize(formula)
  return tokens.map((token) => {
    if (token.kind === 'func') return DE_TO_EN.get(token.text.toUpperCase()) ?? token.text.toUpperCase()
    if (token.kind === 'name') return localBoolean(token.text)
    if (token.kind === 'number') return locale === 'de' ? token.text.replace(',', '.') : token.text
    if (token.text === ';') return ','
    return token.text
  }).join('')
}

function localBoolean(name: string): string {
  const upper = name.toUpperCase()
  if (upper === 'WAHR') return 'TRUE'
  if (upper === 'FALSCH') return 'FALSE'
  return name
}

export function toDisplay(canonical: string, locale: Locale): string {
  if (locale === 'en') return canonical
  return tokenize(canonical, true).map((token) => {
    if (token.kind === 'func') return EN_TO_DE.get(token.text.toUpperCase()) ?? token.text
    if (token.kind === 'name') return token.text.toUpperCase() === 'TRUE' ? 'WAHR' : token.text.toUpperCase() === 'FALSE' ? 'FALSCH' : token.text
    if (token.kind === 'number') return token.text.replace('.', ',')
    if (token.text === ',') return ';'
    return token.text
  }).join('')
}

export type RefPart = { absolute: boolean; index: number }
export type RefParts = { sheet: string; from: { row: RefPart | null; col: RefPart | null }; to: { row: RefPart | null; col: RefPart | null } | null }

function cellParts(text: string): { row: RefPart | null; col: RefPart | null } | null {
  const cell = /^(\$?)([A-Za-z]{1,3})(\$?)(\d+)$/.exec(text)
  if (cell) return { col: { absolute: cell[1] === '$', index: columnIndex(cell[2] ?? '') }, row: { absolute: cell[3] === '$', index: Number(cell[4]) - 1 } }
  const col = /^(\$?)([A-Za-z]{1,3})$/.exec(text)
  if (col) return { col: { absolute: col[1] === '$', index: columnIndex(col[2] ?? '') }, row: null }
  const row = /^(\$?)(\d+)$/.exec(text)
  if (row) return { col: null, row: { absolute: row[1] === '$', index: Number(row[2]) - 1 } }
  return null
}

export function parseRef(text: string): RefParts | null {
  const bang = text.lastIndexOf('!')
  const sheet = bang < 0 ? '' : text.slice(0, bang)
  const body = bang < 0 ? text : text.slice(bang + 1)
  const [a = '', b] = body.split(':')
  const from = cellParts(a)
  if (!from) return null
  const to = b === undefined ? null : cellParts(b)
  return { sheet: sheet === '' ? '' : `${sheet}!`, from, to }
}

function partText(part: { row: RefPart | null; col: RefPart | null }): string {
  const col = part.col ? `${part.col.absolute ? '$' : ''}${columnLabel(part.col.index)}` : ''
  const row = part.row ? `${part.row.absolute ? '$' : ''}${part.row.index + 1}` : ''
  return col + row
}

export function refText(ref: RefParts): string {
  return `${ref.sheet}${partText(ref.from)}${ref.to ? `:${partText(ref.to)}` : ''}`
}

function shiftPart(part: RefPart | null, delta: number, limit: number): RefPart | null | 'bad' {
  if (!part || part.absolute) return part
  const index = part.index + delta
  return index < 0 || index >= limit ? 'bad' : { ...part, index }
}

function shiftCorner(corner: RefParts['from'], rows: number, cols: number): RefParts['from'] | null {
  const row = shiftPart(corner.row, rows, MAX_ROWS)
  const col = shiftPart(corner.col, cols, MAX_COLUMNS)
  return row === 'bad' || col === 'bad' ? null : { row, col }
}

export function shiftRefText(text: string, rows: number, cols: number): string {
  const parsed = parseRef(text)
  if (!parsed) return text
  const from = shiftCorner(parsed.from, rows, cols)
  const to = parsed.to ? shiftCorner(parsed.to, rows, cols) : null
  if (!from || (parsed.to && !to)) return '#REF!'
  return refText({ ...parsed, from, to })
}

export function shiftFormula(canonical: string, rows: number, cols: number): string {
  return tokenize(canonical).map((token) => (token.kind === 'ref' ? shiftRefText(token.text, rows, cols) : token.text)).join('')
}

const CYCLE: readonly (readonly [boolean, boolean])[] = [[true, true], [true, false], [false, true], [false, false]]

function cyclePart(part: { row: RefPart | null; col: RefPart | null }, next: readonly [boolean, boolean]) {
  return { row: part.row ? { ...part.row, absolute: next[0] } : null, col: part.col ? { ...part.col, absolute: next[1] } : null }
}

export function cycleRefText(text: string): string {
  const parsed = parseRef(text)
  if (!parsed) return text
  const current = CYCLE.findIndex(([row, col]) => (parsed.from.row?.absolute ?? row) === row && (parsed.from.col?.absolute ?? col) === col)
  const next = CYCLE[(current + 1) % CYCLE.length] ?? CYCLE[0] ?? [false, false]
  return refText({ ...parsed, from: cyclePart(parsed.from, next), to: parsed.to ? cyclePart(parsed.to, next) : null })
}

export function cycleAt(text: string, caret: number): { text: string; start: number; end: number } | null {
  const token = tokenize(text).find((item) => item.kind === 'ref' && caret >= item.start && caret <= item.end)
  if (!token) return null
  const replaced = cycleRefText(token.text)
  return { text: text.slice(0, token.start) + replaced + text.slice(token.end), start: token.start, end: token.start + replaced.length }
}
