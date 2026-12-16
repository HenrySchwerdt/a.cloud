import type { FileEntry, FolderView } from '@/types/api'

export type FilesProps = { view?: FolderView; entries?: FileEntry[] }
export type EntryUpdate = (entry: FileEntry) => FileEntry | null

function isEntry(value: unknown): value is FileEntry {
  return typeof value === 'object' && value !== null && 'id' in value && 'name' in value && 'isDir' in value
}

function entryList(value: unknown): FileEntry[] | undefined {
  return Array.isArray(value) && value.every(isEntry) ? value : undefined
}

function folderView(value: unknown): FolderView | undefined {
  if (typeof value !== 'object' || value === null || !('folder' in value) || !('entries' in value) || !('crumbs' in value) || !('total' in value) || !('folders' in value) || !('next' in value)) return undefined
  const { folder, entries, crumbs, total, folders, next } = value
  const list = entryList(entries)
  if (!isEntry(folder) || !list || !Array.isArray(crumbs) || typeof total !== 'number' || typeof folders !== 'number' || (typeof next !== 'string' && next !== null)) return undefined
  return { folder, entries: list, crumbs, total, folders, next }
}

export function patchEntries(source: Record<string, unknown>, ids: ReadonlySet<number>, update: EntryUpdate): FilesProps {
  const props: FilesProps = { entries: entryList(source.entries), view: folderView(source.view) }
  const apply = (entries: FileEntry[]): FileEntry[] =>
    entries.flatMap((entry) => {
      if (!ids.has(entry.id)) return [entry]
      const next = update(entry)
      return next ? [next] : []
    })
  const patch: FilesProps = {}
  if (props.entries) patch.entries = apply(props.entries)
  if (props.view) {
    const folder = ids.has(props.view.folder.id) ? (update(props.view.folder) ?? props.view.folder) : props.view.folder
    const crumbs = props.view.crumbs.map((crumb) => (crumb.id === folder.id ? { ...crumb, name: folder.name } : crumb))
    patch.view = { ...props.view, folder, crumbs, entries: apply(props.view.entries) }
  }
  return patch
}

export function idSet(entries: readonly FileEntry[]): Set<number> {
  return new Set(entries.map((entry) => entry.id))
}
