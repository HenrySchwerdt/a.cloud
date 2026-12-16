import type { ReactNode } from 'react'
import { cn } from './shadcn/utils'

type Props = { children: ReactNode; footer?: ReactNode; className?: string }

export function TableCard({ children, footer, className }: Props) {
  return (
    <div data-slot="table-card" className={cn('overflow-hidden rounded-md border border-border bg-background', className)}>
      {children}
      {footer ? <div className="flex min-h-toolbar items-center justify-end gap-2 border-t border-border px-3">{footer}</div> : null}
    </div>
  )
}
