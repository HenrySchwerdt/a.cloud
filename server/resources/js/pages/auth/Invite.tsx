import { Head } from '@inertiajs/react'
import type { InviteView } from '@/types/api'
import { InviteForm } from '@/features/auth'

export default function Invite({ invite, token }: { invite: InviteView; token: string }) {
  return (
    <>
      <Head title="a.cloud" />
      <InviteForm invite={invite} token={token} />
    </>
  )
}
