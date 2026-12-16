import type { ContactView, DuplicateGroup } from '@/types/api'
import { contactsApi } from './contactsApi'

const cache = new Map<string, Promise<ContactView | null>>()

export function loadView(book: string, uid: string, revision: number): Promise<ContactView | null> {
  const key = `${book}/${uid}/${revision}`
  const known = cache.get(key)
  if (known) return known
  for (const stale of [...cache.keys()]) if (!stale.endsWith(`/${revision}`)) cache.delete(stale)
  const fresh = contactsApi.get(book, uid).catch(() => null)
  cache.set(key, fresh)
  return fresh
}

const duplicateCache = new Map<string, Promise<BookGroup[]>>()

export type BookGroup = { book: string; group: DuplicateGroup }

export function loadDuplicates(books: readonly string[], revision: number): Promise<BookGroup[]> {
  const key = `${books.join(',')}@${revision}`
  const known = duplicateCache.get(key)
  if (known) return known
  duplicateCache.clear()
  const fresh = Promise.all(books.map((book) => contactsApi.duplicates(book).then((groups) => groups.map((group) => ({ book, group })))))
    .then((lists) => lists.flat())
    .catch(() => [])
  duplicateCache.set(key, fresh)
  return fresh
}
