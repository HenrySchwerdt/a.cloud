import type { ReactNode } from 'react'
import { Icon, type LucideIcon } from './Icon'

type Props = { icon: LucideIcon; title: string; body?: string; action?: ReactNode; role?: 'alert' | 'status' }

export function EmptyState({ icon, title, body, action, role }: Props) {
  return (
    <div role={role} className="flex min-h-60 flex-col items-center justify-center gap-1 px-4 py-6 text-center">
      <span className="inline-flex flex-none text-subtle">
        <Icon icon={icon} size={24} />
      </span>
      <h2 className="mt-2 text-base font-medium">{title}</h2>
      {body ? <p className="max-w-110 text-sm text-muted-foreground">{body}</p> : null}
      {action ? <div className="mt-3">{action}</div> : null}
    </div>
  )
}
