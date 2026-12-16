import { describe, expect, it } from 'vitest'
import type { ContactList, ContactSummary } from '@/types/api'
import type { ListQuery } from '../data/contactsApi'
import { ContactIndex } from './index'

const QUERY: ListQuery = { book: null, q: '', label: null }

function summary(position: number): ContactSummary {
  return { id: `b/${position}`, uid: String(position), addressBookId: 'b', etag: 'e', fullName: `Person ${position}`, organization: '', email: null, phone: null, labels: [], isFavorite: false, hasPhoto: false }
}

function server(total: number) {
  const calls: number[] = []
  const fetcher = (_query: ListQuery, offset: number, limit: number): Promise<ContactList> => {
    calls.push(offset)
    const contacts = Array.from({ length: Math.max(0, Math.min(limit, total - offset)) }, (_, at) => summary(offset + at))
    return Promise.resolve({ contacts, labels: [{ name: 'Family', count: 2 }], total, isTruncated: false })
  }
  return { calls, fetcher }
}

const settle = () => new Promise<void>((resolve) => globalThis.setTimeout(resolve, 0))

describe('ContactIndex', () => {
  it('loads only the pages near the window of a long list', async () => {
    const { calls, fetcher } = server(10_000)
    const index = new ContactIndex(QUERY, fetcher)
    index.ensure(0, 20)
    index.ensure(5_000, 5_030)
    await settle()
    expect(calls.sort((a, b) => a - b)).toEqual([0, 5_000])
    expect(index.getSnapshot().total).toBe(10_000)
    expect(index.itemAt(5_010)?.fullName).toBe('Person 5010')
    expect(index.itemAt(300)).toBeUndefined()
  })

  it('does not fetch a loaded page again, but refreshes it on request', async () => {
    const { calls, fetcher } = server(250)
    const index = new ContactIndex(QUERY, fetcher)
    index.ensure(0, 10)
    await settle()
    index.ensure(0, 10)
    await settle()
    expect(calls).toEqual([0])
    index.refresh()
    await settle()
    expect(calls).toEqual([0, 0])
  })

  it('drops pages beyond the end after the list shrank', async () => {
    let total = 250
    const index = new ContactIndex(QUERY, (_query, offset) =>
      Promise.resolve({ contacts: Array.from({ length: Math.max(0, Math.min(100, total - offset)) }, (_, at) => summary(offset + at)), labels: [], total, isTruncated: false }),
    )
    index.ensure(0, 250)
    await settle()
    expect(index.itemAt(220)).toBeDefined()
    total = 50
    index.refresh()
    await settle()
    expect(index.itemAt(220)).toBeUndefined()
    expect(index.getSnapshot().total).toBe(50)
  })

  it('collects every contact for select all', async () => {
    const { fetcher } = server(1_200)
    const all = await new ContactIndex(QUERY, fetcher).loadAll()
    expect(all).toHaveLength(1_200)
  })

  it('reports a failed page', async () => {
    const index = new ContactIndex(QUERY, () => Promise.reject(new Error('down')))
    index.ensure(0, 1)
    await settle()
    expect(index.getSnapshot().failed).toBe(true)
  })
})
