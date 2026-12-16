import { router } from '@inertiajs/react'
import type { FileEntry } from '@/types/api'
import { urls, withQuery } from '@/http/url'

export function openEntry(entry: FileEntry): void {
  if (entry.isDir) router.visit(urls.folder(entry.id))
  else router.visit(withQuery('/files/search', { q: entry.name, open: entry.id }))
}
