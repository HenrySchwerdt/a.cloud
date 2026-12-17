import type { ReactNode } from 'react'

export function FieldBlock({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div data-slot="field-block" role="group" aria-label={label} className="flex flex-col gap-1">
      <span aria-hidden="true" className="text-xs font-medium text-muted-foreground">{label}</span>
      {children}
    </div>
  )
}
