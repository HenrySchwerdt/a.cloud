import type { Placeholder, PresentationModel, SlideLayout, SlideParagraph, TextBody } from '@/types/api'
import type { DomParagraph, DomRun } from '@/ui/hooks/textBox/types'
import { defaultsFor, runStyle, type TextRun } from '../render/style'

const INDENT_PT = 27

function cssOf(run: TextRun, scale: number, theme: PresentationModel['theme']): Record<string, string> {
  const style = runStyle(run, scale, '', theme)
  const css: Record<string, string> = {}
  if (style.fontWeight) css['font-weight'] = String(style.fontWeight)
  if (style.fontStyle) css['font-style'] = String(style.fontStyle)
  if (style.textDecoration) css['text-decoration'] = String(style.textDecoration)
  if (style.fontSize) css['font-size'] = `${style.fontSize}px`
  if (style.color) css.color = String(style.color)
  if (style.fontFamily) css['font-family'] = String(style.fontFamily)
  return css
}

function runOf(run: SlideParagraph['runs'][number], scale: number, theme: PresentationModel['theme'], bold: boolean): DomRun {
  if (run.kind === 'break') return { kind: 'break' }
  if (run.kind === 'field') return { kind: 'field', json: JSON.stringify(run), text: run.text }
  return { kind: 'text', text: run.text, css: { ...(bold ? { 'font-weight': '700' } : {}), ...cssOf(run, scale, theme) }, ...(run.href ? { href: run.href } : {}) }
}

export function describe(body: TextBody, placeholder: Placeholder | null, scale: number, theme: PresentationModel['theme'], layout?: SlideLayout): DomParagraph[] {
  const defaults = defaultsFor(placeholder, theme, layout)
  return body.paragraphs.map((paragraph) => {
    const { runs: _runs, ...props } = paragraph
    const size = defaults.size(paragraph.level)
    return {
      props: JSON.stringify(props),
      align: defaults.align(paragraph.align),
      indentPx: paragraph.level * INDENT_PT * scale,
      sizePx: size * scale,
      marker: defaults.marker(paragraph),
      runs: paragraph.runs.map((run) => runOf(run, scale, theme, defaults.bold(paragraph.level))),
    }
  })
}
