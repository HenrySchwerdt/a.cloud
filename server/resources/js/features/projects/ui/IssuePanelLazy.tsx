import { Suspense, lazy, type ComponentProps } from 'react'

const Panel = lazy(() => import('./IssuePanel').then((module) => ({ default: module.IssuePanel })))

export function IssuePanel(props: ComponentProps<typeof Panel>) {
  return (
    <Suspense fallback={<div role="status" aria-busy="true" className="m-6 h-7 animate-pulse rounded-md bg-muted" />}>
      <Panel {...props} />
    </Suspense>
  )
}
