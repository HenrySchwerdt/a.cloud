import type { MailSpan } from '@/types/api'
import { cn } from '@/ui/shadcn/utils'
import { paintBackground, readableText } from './contrast'
import type { BlockEnv } from './env'

function styled(span: MailSpan, env: BlockEnv) {
  const paint = paintBackground(span.background, env.background, env.theme)
  const color = readableText(span.color, paint.background)
  return { color, backgroundColor: paint.css }
}

export function Spans({ spans, env }: { spans: MailSpan[]; env: BlockEnv }) {
  return spans.map((span, index) => {
    const classes = cn(span.bold && 'font-semibold', span.italic && 'italic', span.strike && 'line-through', span.code && 'font-mono text-sm', span.link ? 'text-primary underline' : span.underline && 'underline')
    const style = styled(span, env)
    if (span.link) {
      return (
        <a key={index} href={span.link} target="_blank" rel="noopener noreferrer nofollow" referrerPolicy="no-referrer" className={classes}>
          {span.text}
        </a>
      )
    }
    return (
      <span key={index} className={classes} style={style}>
        {span.text}
      </span>
    )
  })
}
