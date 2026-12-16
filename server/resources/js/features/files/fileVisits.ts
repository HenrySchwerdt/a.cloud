import { router } from '@inertiajs/react'
import type { Errors } from '@inertiajs/core'
import type { FileEntry } from '@/types/api'
import { tNow, tNowPlural } from '@/i18n'
import { notify, notifyError } from '@/ui/hooks/snackbar'
import { patchPaged } from './pagedEntries'
import { idSet, patchEntries, type EntryUpdate } from './propsPatch'

const RELOAD = ['view', 'entries', 'me']

type Verb = 'post' | 'put' | 'delete'

type Step = {
  method: Verb
  url: string
  data?: Record<string, string | number | boolean>
  update?: EntryUpdate
  ids: ReadonlySet<number>
}

function firstError(errors: Errors): string {
  const first = Object.values(errors)[0]
  return typeof first === 'string' ? first : tNow('error.generic')
}

function visitStep(step: Step, onSuccess: () => void, onFailure: () => void): void {
  const { ids, update } = step
  const revert = update ? patchPaged(ids, update) : () => undefined
  router.visit(step.url, {
    method: step.method,
    data: step.data,
    async: true,
    preserveScroll: true,
    preserveState: true,
    only: RELOAD,
    optimistic: update ? (props) => patchEntries(props, ids, update) : undefined,
    onSuccess,
    onError: (errors) => {
      revert()
      notifyError(firstError(errors))
      onFailure()
    },
    onHttpException: () => {
      revert()
      notifyError(tNow('error.generic'))
      onFailure()
      return false
    },
    onNetworkError: () => {
      revert()
      notifyError(tNow('error.network'))
      onFailure()
      return false
    },
  })
}

function runChain(steps: readonly Step[], onDone: () => void): void {
  const [first, ...rest] = steps
  if (!first) {
    onDone()
    return
  }
  visitStep(first, () => runChain(rest, onDone), () => undefined)
}

export function starEntries(entries: readonly FileEntry[], isStarred: boolean): void {
  const ids = idSet(entries)
  const update: EntryUpdate = (entry) => ({ ...entry, isStarred })
  const steps = entries.map((entry): Step => ({ method: 'put', url: `/files/${entry.id}/star`, data: { isStarred }, update, ids }))
  runChain(steps, () => (isStarred ? notify(tNowPlural('toast.starred', entries.length)) : undefined))
}

export function restoreEntries(entries: readonly FileEntry[]): void {
  const ids = idSet(entries)
  const steps = entries.map((entry): Step => ({ method: 'post', url: `/files/${entry.id}/restore`, update: () => null, ids }))
  runChain(steps, () => notify(tNowPlural('toast.restored', entries.length)))
}

export function trashEntries(entries: readonly FileEntry[]): void {
  const ids = idSet(entries)
  const steps = entries.map((entry): Step => ({ method: 'post', url: `/files/${entry.id}/trash`, update: () => null, ids }))
  runChain(steps, () =>
    notify(tNowPlural('toast.trashed', entries.length), {
      action: { label: tNow('common.undo'), run: () => restoreEntries(entries) },
    }),
  )
}

export function purgeEntries(entries: readonly FileEntry[]): void {
  const ids = idSet(entries)
  const steps = entries.map((entry): Step => ({ method: 'delete', url: `/files/${entry.id}`, update: () => null, ids }))
  runChain(steps, () => notify(tNowPlural('toast.purged', entries.length)))
}

export function emptyTrash(): void {
  visitStep(
    { method: 'delete', url: '/files/trash', ids: new Set() },
    () => notify(tNow('toast.trashEmptied')),
    () => undefined,
  )
}

export function renameEntry(entry: FileEntry, parentId: number, name: string, withUndo = true): void {
  const ids = idSet([entry])
  const step: Step = {
    method: 'post',
    url: `/files/${entry.id}/relocate`,
    data: { parentId, name },
    update: (current) => ({ ...current, name }),
    ids,
  }
  visitStep(
    step,
    () => {
      if (withUndo) {
        notify(tNow('toast.renamed'), {
          action: { label: tNow('common.undo'), run: () => renameEntry({ ...entry, name }, parentId, entry.name, false) },
        })
      }
    },
    () => undefined,
  )
}

export function moveEntries(entries: readonly FileEntry[], fromParent: number, toParent: number, folderName: string, withUndo = true): void {
  const ids = idSet(entries)
  const steps = entries.map(
    (entry): Step => ({ method: 'post', url: `/files/${entry.id}/relocate`, data: { parentId: toParent, name: entry.name }, update: () => null, ids }),
  )
  runChain(steps, () => {
    if (!withUndo) return
    notify(tNowPlural('toast.moved', entries.length, { folder: folderName }), {
      action: { label: tNow('common.undo'), run: () => moveEntries(entries, toParent, fromParent, '', false) },
    })
  })
}

export function copyEntries(entries: readonly FileEntry[], parentId: number, sameFolder: boolean): void {
  const steps = entries.map(
    (entry): Step => ({
      method: 'post',
      url: `/files/${entry.id}/copy`,
      data: { parentId, name: sameFolder ? tNow('files.copyName', { name: entry.name }) : entry.name },
      ids: new Set(),
    }),
  )
  runChain(steps, () => notify(tNowPlural('toast.copied', entries.length)))
}

export function createFolder(parentId: number, name: string, onDone: () => void, onError: (message: string) => void): void {
  router.post(
    '/files/folders',
    { parentId, name },
    {
      preserveScroll: true,
      preserveState: true,
      only: RELOAD,
      onSuccess: onDone,
      onError: (errors) => onError(firstError(errors)),
    },
  )
}
