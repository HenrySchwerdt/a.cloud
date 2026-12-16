import { call } from '@/http/client'
import { withQuery } from '@/http/url'
import type { CollectionShare, CreateCollectionShare, ShareRole, AddressBookName, AddressBookView, ContactChanges, ContactList, ContactPatch, ContactView, CreateContactRequest, ContactFields, DuplicateGroup, ImportResult, MergeRequest, RelabelRequest, UpdateContactRequest } from '@/types/api'

export const PAGE_SIZE = 100

export type ListQuery = { book: string | null; q: string; label: string | null }


export const contactsApi = {
  books: () => call<AddressBookView[]>('get', '/contacts/books'),
  createBook: (name: string) => call<AddressBookView>('post', '/contacts/books', { name } satisfies AddressBookName),
  renameBook: (book: string, name: string) => call<AddressBookView>('put', `/contacts/books/${encodeURIComponent(book)}`, { name } satisfies AddressBookName),
  deleteBook: (book: string) => call<null>('delete', `/contacts/books/${encodeURIComponent(book)}`),
  list: (query: ListQuery, offset: number, limit = PAGE_SIZE, signal?: AbortSignal) =>
    call<ContactList>('get', withQuery('/contacts/cards', { book: query.book, q: query.q.trim(), label: query.label, offset, limit }), undefined, signal),
  get: (book: string, uid: string) => call<ContactView>('get', `/contacts/books/${encodeURIComponent(book)}/cards/${encodeURIComponent(uid)}`),
  create: (book: string, fields: ContactFields, photo?: string) =>
    call<ContactChanges>('post', `/contacts/books/${encodeURIComponent(book)}/cards`, { fields, ...(photo ? { photo } : {}) } satisfies CreateContactRequest),
  update: (book: string, uid: string, patch: ContactPatch, expectedEtag: string) =>
    call<ContactChanges>('put', `/contacts/books/${encodeURIComponent(book)}/cards/${encodeURIComponent(uid)}`, { patch, expectedEtag } satisfies UpdateContactRequest),
  remove: (book: string, uid: string, etag: string) => call<ContactChanges>('delete', withQuery(`/contacts/books/${encodeURIComponent(book)}/cards/${encodeURIComponent(uid)}`, { expectedEtag: etag })),
  relabel: (book: string, body: RelabelRequest) => call<ContactChanges>('post', `/contacts/books/${encodeURIComponent(book)}/labels`, body),
  duplicates: (book: string) => call<DuplicateGroup[]>('get', `/contacts/books/${encodeURIComponent(book)}/duplicates`),
  merge: (book: string, body: MergeRequest) => call<ContactChanges>('post', `/contacts/books/${encodeURIComponent(book)}/merge`, body),
  undo: (changeId: string) => call<ContactChanges>('post', `/contacts/changes/${encodeURIComponent(changeId)}/undo`, {}),
  importText: (book: string, text: string) => call<ImportResult>('post', `/contacts/books/${encodeURIComponent(book)}/import`, text),
  shares: (book: string) => call<CollectionShare[]>('get', `/contacts/books/${encodeURIComponent(book)}/shares`),
  createShare: (book: string, body: CreateCollectionShare) => call<CollectionShare>('post', `/contacts/books/${encodeURIComponent(book)}/shares`, body),
  updateShare: (id: number, role: ShareRole) => call<null>('put', `/contacts/shares/${id}`, { role }),
  removeShare: (id: number) => call<null>('delete', `/contacts/shares/${id}`),
  exportUrl: (book: string, uids?: readonly string[]) => withQuery(`/contacts/books/${encodeURIComponent(book)}/export`, { uids: uids?.join(',') }),
}
