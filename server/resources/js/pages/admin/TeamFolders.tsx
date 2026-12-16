import { Head } from '@inertiajs/react'
import type { ReactNode } from 'react'
import type { GroupView, TeamFolderView } from '@/types/api'
import SuiteLayout from '@/layouts/SuiteLayout'
import { TeamFoldersView } from '@/features/admin'
import { useT } from '@/i18n'

export default function TeamFolders({ folders, groups }: { folders: TeamFolderView[]; groups: GroupView[] }) {
  const t = useT()
  return (
    <>
      <Head title={t('admin.nav.teamFolders')} />
      <TeamFoldersView folders={folders} groups={groups} />
    </>
  )
}

TeamFolders.layout = (page: ReactNode) => <SuiteLayout>{page}</SuiteLayout>
