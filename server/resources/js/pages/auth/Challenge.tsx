import { Head } from '@inertiajs/react'
import type { ChallengeView } from '@/types/api'
import { ChallengeForm } from '@/features/auth'

export default function Challenge({ challenge }: { challenge: ChallengeView }) {
  return (
    <>
      <Head title="a.cloud" />
      <ChallengeForm challenge={challenge} />
    </>
  )
}
