import type { ReactNode } from 'react'
import SuiteLayout from '@/layouts/SuiteLayout'
import { Page } from '@/ui/Page'

export default function Permissions() {
  return <Page title="Permissions" />
}

Permissions.layout = (page: ReactNode) => <SuiteLayout>{page}</SuiteLayout>
