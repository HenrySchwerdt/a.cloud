import type { ReactNode } from 'react'
import { Icon, type LucideIcon } from './Icon'
import { cn } from './shadcn/utils'

type Props = {
  title: string
  icon?: LucideIcon
  body?: string
  children?: ReactNode
  action?: ReactNode
  role?: 'alert' | 'status'
  layout?: 'page' | 'fill' | 'note'
}

const LAYOUT = {
  page: 'items-center px-6 py-16 text-center',
  fill: 'h-full w-full items-center justify-center px-6 text-center',
  note: 'items-start rounded-md border border-dashed border-border px-4 py-6',
}

export function Empty({ title, icon, body, children, action, role, layout = 'page' }: Props) {
  const text = body ?? children
  return (
    <div data-slot="empty" role={role} className={cn('flex flex-col gap-1', LAYOUT[layout])}>
      {icon ? <Icon icon={icon} size={24} className="mb-1 text-subtle" /> : null}
      <h2 className="text-base font-semibold">{title}</h2>
      {text ? <p className="max-w-100 text-sm text-muted-foreground">{text}</p> : null}
      {action ? <div className="mt-2 flex gap-2">{action}</div> : null}
    </div>
  )
}
