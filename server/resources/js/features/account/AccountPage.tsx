import type { ReactNode } from 'react'
import { Page } from '@/ui/Page'

type Props = { title: string; lead?: string; children: ReactNode }

export function AccountPage({ title, lead, children }: Props) {
  return (
    <Page title={title} lead={lead}>
      <div className="grid gap-4 pb-8">{children}</div>
    </Page>
  )
}
