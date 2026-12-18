import type { ReactNode } from 'react'
import { InfoIcon, TriangleAlertIcon } from 'lucide-react'
import { Icon } from './Icon'
import { cn } from './shadcn/utils'

type Props = { tone?: 'info' | 'warning' | 'danger'; title?: string; className?: string; children: ReactNode }

export function Callout({ tone = 'info', title, className, children }: Props) {
  const alert = tone === 'warning' || tone === 'danger'
  return (
    <div data-slot="callout" role={alert ? 'alert' : 'note'} className={cn('flex gap-3 rounded-md border bg-sidebar p-3 text-sm', tone === 'danger' ? 'border-destructive' : 'border-border', className)}>
      <span className={cn('mt-0.5 shrink-0', tone === 'danger' ? 'text-destructive' : tone === 'warning' ? 'text-signal-amber' : 'text-muted-foreground')}>
        <Icon icon={alert ? TriangleAlertIcon : InfoIcon} size={16} />
      </span>
      <div className="min-w-0 grid gap-0.5">
        {title ? <p className="font-medium">{title}</p> : null}
        <div className="text-muted-foreground">{children}</div>
      </div>
    </div>
  )
}
