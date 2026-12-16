import type { ReactNode } from 'react'
import SuiteLayout from './SuiteLayout'
import { WikiShell } from '@/features/wiki'

export function wikiLayout(page: ReactNode) {
  return (
    <SuiteLayout>
      <WikiShell>{page}</WikiShell>
    </SuiteLayout>
  )
}
