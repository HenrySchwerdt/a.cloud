import { Head } from '@inertiajs/react'
import type { ReactNode } from 'react'
import type { GroupView, Person } from '@/types/api'
import SuiteLayout from '@/layouts/SuiteLayout'
import { GroupDetail } from '@/features/admin'

export default function Group({ group, members }: { group: GroupView; members: Person[] }) {
  return (
    <>
      <Head title={group.name} />
      <GroupDetail key={group.id} group={group} members={members} />
    </>
  )
}

Group.layout = (page: ReactNode) => <SuiteLayout>{page}</SuiteLayout>
