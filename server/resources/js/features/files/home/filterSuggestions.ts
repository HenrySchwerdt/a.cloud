import { applyFilters, type Filters } from '../filters'
import type { FilesHome } from './types'

export function filterSuggestions(home: FilesHome, filters: Filters, now: number): FilesHome {
  const entries = [...home.folders, ...home.files.map((file) => file.entry)]
  const ids = new Set(applyFilters(entries, filters, now).map((entry) => entry.id))
  return {
    folders: home.folders.filter((folder) => ids.has(folder.id)),
    files: home.files.filter((file) => ids.has(file.entry.id)),
  }
}
