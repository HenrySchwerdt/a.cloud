import type { ReactNode } from 'react'
import { isRouterHref, isSafeHref } from '../linkTarget'
import { SIGNAL_BG, SIGNAL_TEXT, type Signal } from '../theme/signal'
import { cn } from '../shadcn/utils'

export type ChipTone = 'neutral' | 'primary' | 'success' | 'warning' | 'error'

type Props = { label: string; icon?: ReactNode; tone?: ChipTone; signal?: Signal; outlined?: boolean; href?: string; title?: string; spaced?: boolean }

const TONES: Record<ChipTone, Signal> = { neutral: 'gray', primary: 'indigo', success: 'green', warning: 'amber', error: 'red' }

export function StatusChip({ label, icon, tone = 'neutral', signal, outlined = false, href, title, spaced }: Props) {
  const hue = signal ?? TONES[tone]
  const neutral = tone === 'neutral' && !signal
  const leading = icon ? <span className={cn('inline-flex [&_svg]:size-3.5', neutral ? 'text-muted-foreground' : SIGNAL_TEXT[hue])}>{icon}</span> : outlined && neutral ? null : <span className={cn('size-2 shrink-0 rounded-full', SIGNAL_BG[hue])} />
  const safeHref = href && isSafeHref(href) ? href : undefined
  const external = safeHref !== undefined && !isRouterHref(safeHref)
  const classes = cn('inline-flex min-h-5.5 max-w-full shrink-0 items-center gap-1.5 rounded-sm bg-muted px-1.5 py-0.5 text-xs font-medium text-foreground', outlined && 'border border-border bg-transparent', safeHref && 'hover:bg-accent', spaced && 'mb-4')
  const content = (
    <>
      {leading}
      <span className="min-w-0">{label}</span>
    </>
  )
  return safeHref ? (
    <a data-slot="status-chip" href={safeHref} title={title} target={external ? '_blank' : undefined} rel={external ? 'noopener noreferrer' : undefined} className={classes}>
      {content}
    </a>
  ) : (
    <span data-slot="status-chip" title={title} className={classes}>
      {content}
    </span>
  )
}
