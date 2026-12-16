import type { ReactNode } from 'react'
import { cn } from './shadcn/utils'

type Props = { title: string; hint?: string; actions?: ReactNode; children: ReactNode; className?: string }

export function Section({ title, hint, actions, children, className }: Props) {
  return (
    <section data-slot="section" className={cn('grid gap-3 rounded-md border border-border bg-card p-4', className)}>
      <header className="flex min-h-control items-center gap-2">
        <div className="min-w-0 flex-1">
          <h2 className="text-base font-semibold">{title}</h2>
          {hint ? <p className="text-sm text-muted-foreground">{hint}</p> : null}
        </div>
        {actions}
      </header>
      {children}
    </section>
  )
}
