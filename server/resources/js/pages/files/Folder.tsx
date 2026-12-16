import type { ReactNode } from 'react'
import { Head } from '@inertiajs/react'
import type { FolderView } from '@/types/api'
import SuiteLayout from '@/layouts/SuiteLayout'
import { FilesBrowser } from '@/features/files'
import { useT } from '@/i18n'

export default function Folder({ view }: { view: FolderView }) {
  const t = useT()
  const isRoot = view.crumbs.length <= 1
  return (
    <>
      <Head title={isRoot ? t('nav.myFiles') : view.folder.name} />
      <FilesBrowser key={view.folder.id} source={{ view: 'my', entries: view.entries, folder: view.folder, crumbs: view.crumbs, query: '', next: view.next }} />
    </>
  )
}

Folder.layout = (page: ReactNode) => <SuiteLayout>{page}</SuiteLayout>
