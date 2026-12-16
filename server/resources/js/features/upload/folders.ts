import { router } from '@inertiajs/react'
import { httpApi } from '@/http/client'

function createFolder(parentId: number, name: string): Promise<void> {
  return new Promise((resolve) => {
    router.post(
      '/files/folders',
      { parentId, name },
      { async: true, preserveScroll: true, preserveState: true, only: [], onFinish: () => resolve() },
    )
  })
}

export async function ensureFolder(parentId: number, name: string): Promise<number> {
  await createFolder(parentId, name)
  const listing = await httpApi.children(parentId)
  const folder = listing.entries.find((entry) => entry.isDir && entry.name === name)
  if (!folder) throw new Error(name)
  return folder.id
}
