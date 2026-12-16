import { Suspense, lazy, type ComponentProps } from 'react'
import Box from '@mui/material/Box'
import { Skeleton } from '@/ui/Skeleton'

const Panel = lazy(() => import('./IssuePanel').then((module) => ({ default: module.IssuePanel })))

export function IssuePanel(props: ComponentProps<typeof Panel>) {
  return (
    <Suspense fallback={<Box sx={{ p: 3 }}><Skeleton height={28} /></Box>}>
      <Panel {...props} />
    </Suspense>
  )
}
