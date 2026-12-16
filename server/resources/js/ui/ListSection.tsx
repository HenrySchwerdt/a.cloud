import type { ReactNode } from 'react'

export function ListSection({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="mb-6">
      <div className="mb-1 flex min-h-control items-center gap-2 border-b border-border">
        <h2 className="flex-1 text-sm font-medium text-muted-foreground">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  )
}
