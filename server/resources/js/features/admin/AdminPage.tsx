import type { ReactNode } from 'react'
import { Page } from '@/ui/Page'

type Props = { title: string; lead?: string; actions?: ReactNode; children: ReactNode }

export function AdminPage({ title, lead, actions, children }: Props) {
  return (
    <Page title={title} lead={lead} actions={actions}>
      {children}
    </Page>
  )
}
