import { Head } from '@inertiajs/react'
import type { FolderView, PublicShare as PublicShareData } from '@/types/api'
import { PublicShare } from '@/features/public'

export default function Share({ share, view }: { share: PublicShareData; view: FolderView | null }) {
  return (
    <>
      <Head title={share.entry?.name ?? 'a.cloud'} />
      <PublicShare share={share} view={view} />
    </>
  )
}
