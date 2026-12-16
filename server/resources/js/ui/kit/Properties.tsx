import type { ReactNode } from 'react'

export function Properties({ children, label }: { children: ReactNode; label?: string }) {
  return (
    <dl aria-label={label} data-slot="properties" className="grid grid-cols-[minmax(6rem,8rem)_1fr] items-center gap-x-2">
      {children}
    </dl>
  )
}

export function Property({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <>
      <dt className="flex h-control items-center truncate text-sm text-muted-foreground">{label}</dt>
      <dd className="m-0 flex min-h-control min-w-0 items-center text-sm">{children}</dd>
    </>
  )
}
