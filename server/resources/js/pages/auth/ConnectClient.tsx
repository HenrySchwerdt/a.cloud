import { Head } from '@inertiajs/react'
import type { LoginFlowView } from '@/types/api'
import { ConnectClient } from '@/features/auth'

export default function ConnectClientPage({ flow }: { flow: LoginFlowView }) {
  return (
    <>
      <Head title="a.cloud" />
      <ConnectClient flow={flow} />
    </>
  )
}
