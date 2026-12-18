import type { ReactNode } from 'react'
import { AppHeader } from './AppHeader'

type Props = { title?: string; lead?: string; actions?: ReactNode; leading?: ReactNode; children: ReactNode }

export function Page({ title, lead, actions, leading, children }: Props) {
  return (
    <div data-slot="page" className="flex h-full min-h-0 flex-col text-foreground">
      {title ? <AppHeader title={title} leading={leading} actions={actions} /> : null}
      <div className="scroll-thin min-h-0 flex-1 overflow-y-auto px-4 py-4 md:px-6">
        {lead ? <p className="mb-4 text-sm text-muted-foreground">{lead}</p> : null}
        {children}
      </div>
    </div>
  )
}
