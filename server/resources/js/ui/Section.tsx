import { useState, type ReactNode } from 'react'
import { ChevronRightIcon } from 'lucide-react'
import { IconButton } from './Button'
import { cn } from './shadcn/utils'

type Props = { title: string; hint?: string; actions?: ReactNode; children: ReactNode; framed?: boolean; collapsible?: boolean; className?: string }

export function Section({ title, hint, actions, children, framed = false, collapsible = false, className }: Props) {
  const [open, setOpen] = useState(true)
  return (
    <section data-slot="section" aria-label={title} className={cn('grid min-w-0 content-start gap-2', framed && 'gap-3 rounded-md border border-border bg-card p-4', className)}>
      <header className="flex min-h-control items-center gap-2">
        {collapsible ? <IconButton small icon={ChevronRightIcon} label={title} aria-expanded={open} onClick={() => setOpen(!open)} className={open ? 'rotate-90' : undefined} /> : null}
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-sm font-semibold">{title}</h2>
          {hint ? <p className="text-sm text-muted-foreground">{hint}</p> : null}
        </div>
        {actions && open ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
      </header>
      {open ? children : null}
    </section>
  )
}
