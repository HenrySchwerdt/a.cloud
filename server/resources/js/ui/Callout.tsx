import type { ReactNode } from 'react'
import { InfoIcon, TriangleAlertIcon } from 'lucide-react'
import { Icon } from './Icon'
import { cn } from './shadcn/utils'

type Props = { tone?: 'info' | 'warning'; title?: string; children: ReactNode }

export function Callout({ tone = 'info', title, children }: Props) {
  return (
    <div data-slot="callout" role={tone === 'warning' ? 'alert' : 'note'} className="flex gap-3 rounded-md border border-border bg-sidebar p-3 text-sm">
      <span className={cn('mt-0.5 shrink-0', tone === 'warning' ? 'text-signal-amber' : 'text-muted-foreground')}>
        <Icon icon={tone === 'warning' ? TriangleAlertIcon : InfoIcon} size={16} />
      </span>
      <div className="min-w-0 grid gap-0.5">
        {title ? <p className="font-medium">{title}</p> : null}
        <div className="text-muted-foreground">{children}</div>
      </div>
    </div>
  )
}
