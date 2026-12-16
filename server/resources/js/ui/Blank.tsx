import type { ReactNode } from 'react'
import { Icon, type LucideIcon } from './Icon'

type Props = { icon: LucideIcon; title: string; body?: string; action?: ReactNode }

export function Blank({ icon, title, body, action }: Props) {
  return (
    <div data-slot="blank" className="flex h-full w-full flex-col items-center justify-center gap-2 px-6 text-center">
      <span className="text-subtle">
        <Icon icon={icon} size={24} />
      </span>
      <h2 className="text-md font-semibold text-foreground">{title}</h2>
      {body ? <p className="max-w-80 text-sm text-muted-foreground">{body}</p> : null}
      {action ? <div className="mt-1">{action}</div> : null}
    </div>
  )
}
