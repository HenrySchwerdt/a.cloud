import type { ReactNode } from 'react'

type Props = { title: string; children?: ReactNode; action?: ReactNode }

export function EmptyNote({ title, children, action }: Props) {
  return (
    <div data-slot="empty-note" className="grid justify-items-start gap-1 rounded-md border border-dashed border-border px-4 py-6">
      <p className="text-base font-medium">{title}</p>
      {children ? <p className="text-sm text-muted-foreground">{children}</p> : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  )
}
