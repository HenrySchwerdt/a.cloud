import { Suspense, lazy } from 'react'
import { usePendingConfirmation } from '@/http/confirmation'

const ConfirmDialog = lazy(() => import('@/features/security/ConfirmDialog'))

export function ConfirmHost() {
  return usePendingConfirmation() ? (
    <Suspense fallback={null}>
      <ConfirmDialog />
    </Suspense>
  ) : null
}
