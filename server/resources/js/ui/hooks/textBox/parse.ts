import type { ParsedParagraph, ParsedRun } from './types'

type Style = { bold?: boolean; italic?: boolean; underline?: boolean; strike?: boolean; sizePx?: number; color?: string; fontFamily?: string; href?: string }

const BLOCKS = new Set(['DIV', 'P', 'LI', 'H1', 'H2', 'H3'])

function rgbToHex(value: string): string | undefined {
  const match = /^rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(value.trim())
  if (match) return `#${[match[1], match[2], match[3]].map((part) => Number(part).toString(16).padStart(2, '0')).join('').toUpperCase()}`
  return /^#[0-9a-f]{6}$/i.test(value.trim()) ? value.trim().toUpperCase() : undefined
}

function styleOf(element: HTMLElement, inherited: Style): Style {
  const next: Style = { ...inherited }
  const css = element.style
  const tag = element.tagName
  if (tag === 'B' || tag === 'STRONG' || css.fontWeight === 'bold' || Number(css.fontWeight) >= 600) next.bold = true
  if (css.fontWeight === 'normal' || css.fontWeight === '400') delete next.bold
  if (tag === 'I' || tag === 'EM' || css.fontStyle === 'italic') next.italic = true
  if (css.fontStyle === 'normal') delete next.italic
  const decoration = css.textDecorationLine || css.textDecoration
  if (tag === 'U' || decoration.includes('underline')) next.underline = true
  if (tag === 'S' || tag === 'STRIKE' || tag === 'DEL' || decoration.includes('line-through')) next.strike = true
  if (element instanceof HTMLAnchorElement && element.getAttribute('href')) next.href = element.getAttribute('href') ?? undefined
  const color = css.color ? rgbToHex(css.color) : tag === 'FONT' ? rgbToHex(element.getAttribute('color') ?? '') : undefined
  if (color) next.color = color
  if (css.fontSize.endsWith('px')) next.sizePx = Number.parseFloat(css.fontSize)
  const family = css.fontFamily.replace(/["']/g, '').split(',')[0]?.trim()
  if (family) next.fontFamily = family
  return next
}

function collect(node: Node, style: Style, out: ParsedRun[]): void {
  if (node.nodeType === Node.TEXT_NODE) {
    const text = (node.textContent ?? '').replace(/\u00a0/g, ' ')
    if (text) out.push({ kind: 'text', text, ...style })
    return
  }
  if (!(node instanceof HTMLElement) || 'marker' in node.dataset) return
  if (node.dataset.run) {
    out.push({ kind: 'field', json: node.dataset.run })
    return
  }
  if (node.tagName === 'BR') {
    if (node.nextSibling) out.push({ kind: 'break' })
    return
  }
  const next = styleOf(node, style)
  node.childNodes.forEach((child) => collect(child, next, out))
}

function sameStyle(a: ParsedRun, b: ParsedRun): boolean {
  if (a.kind !== 'text' || b.kind !== 'text') return false
  const { text: _a, ...left } = a
  const { text: _b, ...right } = b
  return JSON.stringify(left) === JSON.stringify(right)
}

function paragraphOf(block: HTMLElement, bulleted: boolean): ParsedParagraph {
  const raw: ParsedRun[] = []
  block.childNodes.forEach((child) => collect(child, {}, raw))
  const runs: ParsedRun[] = []
  for (const run of raw) {
    const last = runs[runs.length - 1]
    if (last && last.kind === 'text' && run.kind === 'text' && sameStyle(last, run)) last.text += run.text
    else runs.push({ ...run })
  }
  const props = block.dataset.props ?? null
  const withBullet = bulleted && props ? JSON.stringify({ ...JSON.parse(props), bullet: { kind: 'char', char: '•' } }) : props
  return { props: withBullet, runs }
}

export function parseDom(root: HTMLElement): ParsedParagraph[] {
  const paragraphs: ParsedParagraph[] = []
  let loose: HTMLElement | null = null
  const flush = () => {
    if (loose) paragraphs.push(paragraphOf(loose, false))
    loose = null
  }
  const visit = (node: Node, bulleted: boolean) => {
    if (node instanceof HTMLElement && (node.tagName === 'UL' || node.tagName === 'OL')) {
      flush()
      node.childNodes.forEach((child) => visit(child, true))
    } else if (node instanceof HTMLElement && BLOCKS.has(node.tagName)) {
      flush()
      paragraphs.push(paragraphOf(node, bulleted))
    } else {
      loose ??= document.createElement('div')
      loose.append(node.cloneNode(true))
    }
  }
  root.childNodes.forEach((child) => visit(child, false))
  flush()
  return paragraphs
}
