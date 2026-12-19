import type { MailSpan } from '@/types/api'
import { isActiveHref } from '@/http/href'
import { cn } from '@/ui/cn'
import { paintBackground, readableText } from './contrast'
import type { BlockEnv } from './env'

function styled(span: MailSpan, env: BlockEnv) {
  const paint = paintBackground(span.background, env.background, env.theme)
  const color = readableText(span.color, paint.background)
  return { color, backgroundColor: paint.css }
}

export function Spans({ spans, env }: { spans: MailSpan[]; env: BlockEnv }) {
  return spans.map((span, index) => {
    const safeLink = span.link && isActiveHref(span.link) ? span.link : null
    const classes = cn(span.bold && 'font-semibold', span.italic && 'italic', span.strike && 'line-through', span.code && 'font-mono text-sm', safeLink ? 'text-primary underline' : span.underline && 'underline')
    if (safeLink) {
      return (
        <a key={index} href={safeLink} target="_blank" rel="noopener noreferrer nofollow" referrerPolicy="no-referrer" className={classes}>
          {span.text}
        </a>
      )
    }
    return (
      <span key={index} className={classes} style={styled(span, env)}>
        {span.text}
      </span>
    )
  })
}
