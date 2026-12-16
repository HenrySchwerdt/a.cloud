import type { ReactNode } from 'react'
import { cn } from './shadcn/utils'

type Width = 'narrow' | 'default' | 'full'

type Props = { title?: string; lead?: string; actions?: ReactNode; width?: Width; children: ReactNode }

const WIDTHS: Record<Width, string> = { narrow: 'max-w-180', default: 'max-w-300', full: 'max-w-none' }

export function Page({ title, lead, actions, width = 'default', children }: Props) {
  return (
    <div data-slot="page" className="scroll-thin h-full overflow-y-auto px-4 py-4 text-foreground md:px-6 md:py-6">
      <div className={cn('w-full', WIDTHS[width])}>
        {title ? (
          <header className={cn('flex min-h-toolbar flex-wrap items-center gap-2', lead ? 'mb-0.5' : 'mb-4')}>
            <h1 className="min-w-60 flex-1 text-xl font-semibold tracking-tight">{title}</h1>
            {actions}
          </header>
        ) : null}
        {lead ? <p className="mb-4 text-sm text-muted-foreground">{lead}</p> : null}
        {children}
      </div>
    </div>
  )
}
