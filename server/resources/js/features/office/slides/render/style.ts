import type { CSSProperties } from 'react'
import type { Fill, Line, Placeholder, PresentationModel, SlideLayout, SlideParagraph, SlideRun, TextLevel } from '@/types/api'

export type TextRun = Extract<SlideRun, { kind: 'text' }>

export function hexOf(color: string): string {
  return color.startsWith('#') ? color : `#${color}`
}

export function fillColor(fill: Fill | null | undefined, theme: PresentationModel['theme']): string | undefined {
  if (!fill || fill.type === 'none') return undefined
  if (fill.type === 'opaque') return fill.color ? hexOf(fill.color) : undefined
  if (fill.theme && theme.colors[fill.theme]) return hexOf(theme.colors[fill.theme] ?? fill.color)
  return hexOf(fill.color)
}

export function fillStyle(fill: Fill | null | undefined, theme: PresentationModel['theme'], urlOf: (src: string) => string): CSSProperties {
  if (fill?.type === 'opaque' && fill.src) return { backgroundImage: `url("${urlOf(fill.src)}")`, backgroundSize: '100% 100%', backgroundRepeat: 'no-repeat', backgroundColor: fill.color ? hexOf(fill.color) : undefined }
  const color = fillColor(fill, theme)
  return color ? { background: color } : {}
}

export function shadowFilter(on: boolean | undefined, pt: number): string | undefined {
  return on ? `drop-shadow(${3 * pt}px ${3 * pt}px ${4 * pt}px rgb(0 0 0 / 0.4))` : undefined
}

export function lineStyle(line: Line | null | undefined, scale: number): CSSProperties {
  if (!line || line.color === null) return {}
  const width = Math.max(1, (line.width ?? 1) * scale)
  return { border: `${width}px ${line.dash && line.dash !== 'solid' ? 'dashed' : 'solid'} ${hexOf(line.color)}` }
}

export type Defaults = {
  size: (level: number) => number
  bold: (level: number) => boolean
  align: (explicit: string | undefined) => 'left' | 'center' | 'right' | 'justify'
  marker: (paragraph: SlideParagraph) => string | null
  anchor: string
}

const FALLBACK_SIZE = 18

function groupOf(placeholder: Placeholder | null | undefined): string {
  const kind = placeholder?.type
  if (kind === 'ctrTitle' || kind === 'title') return 'title'
  return placeholder ? 'body' : 'other'
}

export function defaultsFor(placeholder: Placeholder | null | undefined, theme: PresentationModel['theme'], layout: SlideLayout | undefined): Defaults {
  const levels = theme.textStyles[groupOf(placeholder)] ?? []
  const box = placeholder ? layout?.placeholders.find((item) => item.type === placeholder.type && item.idx === placeholder.idx) : undefined
  const level = (n: number): TextLevel | undefined => (n === 0 ? { ...levels[0], ...box?.level } : levels[n])
  const kind = placeholder?.type
  const centered = kind === 'ctrTitle' || kind === 'subTitle'
  return {
    size: (n) => level(n)?.size ?? (groupOf(placeholder) === 'title' ? 44 : groupOf(placeholder) === 'body' ? Math.max(14, 28 - n * 4) : FALLBACK_SIZE),
    bold: (n) => level(n)?.bold === true,
    align: (explicit) => {
      const value = explicit ?? level(0)?.align ?? (centered ? 'center' : 'left')
      return value === 'center' || value === 'right' || value === 'justify' ? value : 'left'
    },
    marker: (paragraph) => {
      const bullet = paragraph.bullet
      if (bullet?.kind === 'none') return null
      if (bullet?.kind === 'char') return bullet.char
      if (bullet?.kind === 'auto') return '1.'
      const inherited = level(paragraph.level)?.bullet
      return (inherited ?? (groupOf(placeholder) === 'body' && kind !== 'subTitle')) ? '•' : null
    },
    anchor: kind === 'title' || kind === 'ctrTitle' ? 'middle' : 'top',
  }
}

export function anchorJustify(anchor: string | undefined, defaults: Defaults): string {
  const resolved = anchor === 'middle' || anchor === 'bottom' || anchor === 'top' ? anchor : defaults.anchor
  return resolved === 'middle' ? 'center' : resolved === 'bottom' ? 'flex-end' : 'flex-start'
}

export function runStyle(run: TextRun, scale: number, fallback: string, theme: PresentationModel['theme']): CSSProperties {
  const decorations = [run.underline ? 'underline' : '', run.strike ? 'line-through' : ''].filter(Boolean).join(' ')
  return {
    fontWeight: run.bold ? 700 : undefined,
    fontStyle: run.italic ? 'italic' : undefined,
    textDecoration: decorations || undefined,
    fontSize: run.size ? run.size * scale : undefined,
    color: run.color ? hexOf(theme.colors[run.color] ?? run.color) : fallback,
    fontFamily: run.fontFamily ?? undefined,
  }
}

export function safeLink(href: string): boolean {
  return /^(https?:|mailto:)/i.test(href)
}

export function normalizeLink(input: string): string | null {
  const value = input.trim()
  if (value === '') return null
  if (/^(https?:|mailto:)/i.test(value)) return value
  if (/^[a-z][a-z0-9+.-]*:/i.test(value)) return null
  return `https://${value}`
}
