import type { FileEntry } from '@/types/api'
import type { Sorting } from './viewState'

export function sortEntries(entries: readonly FileEntry[], sorting: Sorting, locale: string): FileEntry[] {
  const collator = new Intl.Collator(locale, { numeric: true, sensitivity: 'base' })
  const factor = sorting.dir === 'asc' ? 1 : -1
  const compare = (a: FileEntry, b: FileEntry): number => {
    if (sorting.key === 'modified') return a.modifiedAt - b.modifiedAt
    if (sorting.key === 'size') return a.size - b.size
    return collator.compare(a.name, b.name)
  }
  return [...entries].sort((a, b) => {
    if (a.isDir !== b.isDir) return a.isDir ? -1 : 1
    const primary = compare(a, b) * factor
    return primary !== 0 ? primary : collator.compare(a.name, b.name)
  })
}
