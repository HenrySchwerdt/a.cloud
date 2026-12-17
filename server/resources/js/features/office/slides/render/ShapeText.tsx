import type { Placeholder, PresentationModel, SlideLayout, TextBody } from '@/types/api'
import { anchorJustify, defaultsFor, hexOf, runStyle, safeLink } from './style'

type Props = { body: TextBody; placeholder: Placeholder | null; layout?: SlideLayout | undefined; scale: number; theme: PresentationModel['theme']; color: string }

const INDENT_PT = 27

export function ShapeText({ body, placeholder, layout, scale, theme, color }: Props) {
  const defaults = defaultsFor(placeholder, theme, layout)
  return (
    <div className="relative flex size-full flex-col overflow-hidden" style={{ justifyContent: anchorJustify(body.anchor, defaults), padding: `${3.6 * scale}px ${7.2 * scale}px`, fontSize: defaults.size(0) * scale, fontFamily: theme.minorFont, color }}>
      {body.paragraphs.map((paragraph, index) => {
        const marker = defaults.marker(paragraph)
        const size = defaults.size(paragraph.level)
        const base = defaults.bold(paragraph.level)
        return (
          <div key={index} style={{ minHeight: `${size * scale}px`, textAlign: defaults.align(paragraph.align), marginLeft: paragraph.level * INDENT_PT * scale, fontSize: size * scale, lineHeight: paragraph.lineSpacing && paragraph.lineSpacing <= 3 ? paragraph.lineSpacing : 1.15, paddingTop: (paragraph.spaceBefore ?? 0) * scale }}>
            {marker ? <span data-marker="" className="inline-block" style={{ width: `${size * scale}px` }}>{marker}</span> : null}
            {paragraph.runs.map((run, at) => run.kind === 'text' ? (run.href && safeLink(run.href) ? <a key={at} href={run.href} target="_blank" rel="noreferrer" style={{ ...(base ? { fontWeight: 700 } : {}), ...runStyle(run, scale, hexOf(theme.colors.hlink ?? '#0563C1'), theme), textDecoration: 'underline' }}>{run.text}</a> : <span key={at} style={{ ...(base ? { fontWeight: 700 } : {}), ...runStyle(run, scale, hexOf(color), theme) }}>{run.text}</span>) : run.kind === 'break' ? <br key={at} /> : <span key={at}>{run.text}</span>)}
          </div>
        )
      })}
    </div>
  )
}
