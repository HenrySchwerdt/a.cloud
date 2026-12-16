import type { ReactNode } from 'react'
import { Icon, type LucideIcon } from './Icon'

type Props = { icon: LucideIcon; title: string; body?: string; action?: ReactNode; role?: 'status' | 'alert' }

export function EmptyHint({ icon, title, body, action, role }: Props) {
  return (
    <div role={role} className="flex flex-col items-center gap-1 px-6 py-16 text-center">
      <span className="mb-2 text-subtle">
        <Icon icon={icon} size={24} />
      </span>
      <h2 className="text-base font-semibold">{title}</h2>
      {body ? <p className="max-w-96 text-sm text-muted-foreground">{body}</p> : null}
      {action ? <div className="mt-3 flex gap-2">{action}</div> : null}
    </div>
  )
}
