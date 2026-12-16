import type { ReactNode } from 'react'
import { Icon, type LucideIcon } from './Icon'
import { cn } from './shadcn/utils'

type EmptyProps = { icon: LucideIcon; title: string; body?: string; action?: ReactNode; role?: 'alert' | 'status' }

export function Empty({ icon, title, body, action, role }: EmptyProps) {
  return (
    <div data-slot="empty" role={role} className="flex flex-col items-center gap-1 px-4 py-10 text-center">
      <Icon icon={icon} size={24} className="text-subtle" />
      <h2 className="mt-1 text-md font-semibold">{title}</h2>
      {body ? <p className="max-w-100 text-sm text-muted-foreground">{body}</p> : null}
      {action ? <div className="mt-3 flex gap-2">{action}</div> : null}
    </div>
  )
}

export function Loading({ rows = 3, className }: { rows?: number; className?: string }) {
  return (
    <div role="status" aria-busy="true" data-slot="loading" className={cn('grid gap-2', className)}>
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className={cn('h-5 animate-pulse rounded-md bg-muted', index % 3 === 1 && 'w-4/5', index % 3 === 2 && 'w-2/3')} />
      ))}
    </div>
  )
}
