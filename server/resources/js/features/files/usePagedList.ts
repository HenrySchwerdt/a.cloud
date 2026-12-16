import { useReducer } from 'react'
import { call } from '@/http/client'
import type { FileEntry, FileList, SelectedIds } from '@/types/api'
import { isFiltering, noFilters, type Filters } from './filters'
import { appendPaged, setPaged, usePaged } from './pagedEntries'
import type { Sorting } from './viewState'

type State = { filters: Filters; busy: boolean }
const merge = (state: State, change: Partial<State>): State => ({ ...state, ...change })

type Input = { parentId: number | null; firstPage: readonly FileEntry[]; firstNext: string | null; sorting: Sorting }

export function listQuery(sorting: Sorting, filters: Filters, after?: string): string {
  const query = new URLSearchParams({ sort: sorting.key, dir: sorting.dir })
  if (filters.kind) query.set('kind', filters.kind)
  if (filters.owner !== null) query.set('people', String(filters.owner))
  if (filters.modified) query.set('modified', filters.modified)
  if (after) query.set('after', after)
  return query.toString()
}

function keyOf(parentId: number | null, sorting: Sorting, filters: Filters): string {
  return `${parentId}|${listQuery(sorting, filters)}`
}

export function usePagedList({ parentId, firstPage, firstNext, sorting }: Input) {
  const [state, patch] = useReducer(merge, { filters: noFilters, busy: false })
  const { filters, busy } = state
  const paged = usePaged()
  const key = keyOf(parentId, sorting, filters)
  const mine = paged?.key === key ? paged : null
  const serverSide = parentId !== null
  const filtering = serverSide && isFiltering(filters)
  const entries = mine?.whole ? mine.entries : filtering ? [] : [...firstPage, ...(mine?.entries.filter((entry) => !firstPage.some((first) => first.id === entry.id)) ?? [])]
  const next = mine ? mine.next : filtering ? null : firstNext

  const reload = async (nextFilters: Filters, nextSorting: Sorting) => {
    if (parentId === null) return
    const target = keyOf(parentId, nextSorting, nextFilters)
    if (!isFiltering(nextFilters)) {
      setPaged(null)
      return
    }
    patch({ busy: true })
    setPaged({ key: target, entries: [], next: null, whole: true })
    const list = await call<FileList>('get', `/files/folders/${parentId}/entries?${listQuery(nextSorting, nextFilters)}`)
    setPaged({ key: target, entries: list.entries, next: list.next, whole: true })
    patch({ busy: false })
  }

  const changeFilters = (nextFilters: Filters) => {
    patch({ filters: nextFilters })
    void reload(nextFilters, sorting)
  }
  const changeSorting = (nextSorting: Sorting) => {
    if (filtering) void reload(filters, nextSorting)
  }

  const loadMore = () => {
    if (busy || next === null || parentId === null) return
    patch({ busy: true })
    const cursor = next
    const startKey = key
    if (!mine) setPaged({ key, entries: [], next, whole: false })
    void call<FileList>('get', `/files/folders/${parentId}/entries?${listQuery(sorting, filters, cursor)}`)
      .then((list) => appendPaged(startKey, list.entries, list.next))
      .finally(() => patch({ busy: false }))
  }

  const selectEverything = async (): Promise<number[]> => {
    if (parentId === null) return []
    const base = listQuery(sorting, filters)
    const everything = await call<SelectedIds>('post', `/files/select?folderId=${parentId}&${base}`)
    let cursor = next
    if (!mine && cursor !== null) setPaged({ key, entries: [], next: cursor, whole: false })
    while (cursor !== null) {
      const list = await call<FileList>('get', `/files/folders/${parentId}/entries?${listQuery(sorting, filters, cursor)}`)
      appendPaged(key, list.entries, list.next)
      cursor = list.next
    }
    return everything.ids
  }

  return { entries, next, busy, filters, changeFilters, changeSorting, loadMore, selectEverything }
}
