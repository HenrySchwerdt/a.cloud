import type { ContactList, ContactSummary, LabelCount } from '@/types/api'
import { PAGE_SIZE, type ListQuery } from '../data/contactsApi'

export type Fetcher = (query: ListQuery, offset: number, limit: number) => Promise<ContactList>

export type IndexSnapshot = {
  version: number
  total: number | null
  labels: readonly LabelCount[]
  failed: boolean
  truncated: boolean
}

const MAX_PAGE = 500

export class ContactIndex {
  private readonly pages = new Map<number, readonly ContactSummary[]>()
  private readonly pending = new Set<number>()
  private readonly listeners = new Set<() => void>()
  private snapshot: IndexSnapshot = { version: 0, total: null, labels: [], failed: false, truncated: false }

  constructor(
    readonly query: ListQuery,
    private readonly fetcher: Fetcher,
  ) {}

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  getSnapshot = (): IndexSnapshot => this.snapshot

  itemAt(index: number): ContactSummary | undefined {
    return this.pages.get(Math.floor(index / PAGE_SIZE))?.[index % PAGE_SIZE]
  }

  ensure(first: number, last: number): void {
    const from = Math.floor(Math.max(0, first) / PAGE_SIZE)
    const to = Math.floor(Math.max(0, last) / PAGE_SIZE)
    for (let page = from; page <= to; page += 1) {
      if (!this.pages.has(page)) this.fetchPage(page)
    }
  }

  refresh(): void {
    const loaded = [...this.pages.keys()]
    for (const page of loaded.length > 0 ? loaded : [0]) this.fetchPage(page)
  }

  async loadAll(): Promise<ContactSummary[]> {
    const all: ContactSummary[] = []
    for (let offset = 0; ; offset += MAX_PAGE) {
      const part = await this.fetcher(this.query, offset, MAX_PAGE)
      all.push(...part.contacts)
      if (part.contacts.length < MAX_PAGE || all.length >= part.total) return all
    }
  }

  private fetchPage(page: number): void {
    if (this.pending.has(page)) return
    this.pending.add(page)
    this.fetcher(this.query, page * PAGE_SIZE, PAGE_SIZE).then(
      (list) => this.receive(page, list),
      () => this.fail(page),
    )
  }

  private receive(page: number, list: ContactList): void {
    this.pending.delete(page)
    this.pages.set(page, list.contacts)
    const lastPage = Math.max(0, Math.ceil(list.total / PAGE_SIZE) - 1)
    for (const known of [...this.pages.keys()]) if (known > lastPage) this.pages.delete(known)
    this.publish({ version: this.snapshot.version + 1, total: list.total, labels: list.labels, failed: false, truncated: list.isTruncated })
  }

  private fail(page: number): void {
    this.pending.delete(page)
    this.publish({ ...this.snapshot, version: this.snapshot.version + 1, failed: true })
  }

  private publish(next: IndexSnapshot): void {
    this.snapshot = next
    this.listeners.forEach((listener) => listener())
  }
}

const RECENT = 8
const recent = new Map<string, ContactIndex>()

export function indexFor(query: ListQuery, fetcher: Fetcher): ContactIndex {
  const key = JSON.stringify(query)
  const known = recent.get(key)
  if (known) {
    recent.delete(key)
    recent.set(key, known)
    return known
  }
  const created = new ContactIndex(query, fetcher)
  recent.set(key, created)
  for (const old of [...recent.keys()].slice(0, Math.max(0, recent.size - RECENT))) recent.delete(old)
  return created
}
