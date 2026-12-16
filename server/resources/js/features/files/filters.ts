import type { FileEntry } from '@/types/api'
import { fileKind, type FileKind } from '@/ui/fileKind'

export type KindFilter = 'folder' | 'doc' | 'sheet' | 'slides' | 'pdf' | 'image' | 'video' | 'audio' | 'archive'
export type ModifiedFilter = 'today' | 'week' | 'month' | 'year'

export type Filters = {
  kind: KindFilter | null
  owner: number | null
  modified: ModifiedFilter | null
}

export const noFilters: Filters = { kind: null, owner: null, modified: null }

export const KIND_OPTIONS: readonly KindFilter[] = ['folder', 'doc', 'sheet', 'slides', 'pdf', 'image', 'video', 'audio', 'archive']
export const MODIFIED_OPTIONS: readonly ModifiedFilter[] = ['today', 'week', 'month', 'year']

const DAY = 86_400
const WINDOW: Record<ModifiedFilter, number> = { today: DAY, week: 7 * DAY, month: 30 * DAY, year: 365 * DAY }

export function isFiltering(filters: Filters): boolean {
  return filters.kind !== null || filters.owner !== null || filters.modified !== null
}

function matchesKind(entry: FileEntry, kind: KindFilter): boolean {
  const actual: FileKind = fileKind(entry.mime, entry.name, entry.isDir)
  return kind === 'doc' ? actual === 'doc' || actual === 'text' : actual === kind
}

export function applyFilters(entries: readonly FileEntry[], filters: Filters, now: number): FileEntry[] {
  if (!isFiltering(filters)) return [...entries]
  return entries.filter((entry) => {
    if (filters.kind !== null && !matchesKind(entry, filters.kind)) return false
    if (filters.owner !== null && entry.owner.id !== filters.owner) return false
    if (filters.modified !== null && now - entry.modifiedAt > WINDOW[filters.modified]) return false
    return true
  })
}

export function ownersOf(entries: readonly FileEntry[]): { id: number; name: string }[] {
  const seen = new Map<number, string>()
  for (const entry of entries) seen.set(entry.owner.id, entry.owner.displayName)
  return [...seen].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name))
}
