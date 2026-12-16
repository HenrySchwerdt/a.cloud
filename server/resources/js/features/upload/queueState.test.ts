import fc from 'fast-check'
import { describe, expect, test } from 'vitest'
import { entryOf } from '@/test-utils'
import { emptyQueue, isOpen, reduce, type ConflictChoice, type QueueEvent, type QueueState } from './queueState'

const noDirs: string[] = []
const file = (name: string) => ({ name, size: 100, mime: 'text/plain', dirs: noDirs })
const withFiles = (count: number): QueueState =>
  reduce(emptyQueue, { type: 'add', parentId: 1, files: Array.from({ length: count }, (_, index) => file(`f${index}`)) })
const statusOf = (state: QueueState, id: number) => state.items.find((item) => item.id === id)?.status

describe('reduce transitions', () => {
  test('add queues items with fresh ids', () => {
    const state = reduce(withFiles(2), { type: 'add', parentId: 3, files: [file('x')] })
    expect(state.items.map((item) => item.id)).toEqual([1, 2, 3])
    expect(state.items[2]).toMatchObject({ parentId: 3, status: 'queued', loaded: 0 })
  })

  test('start moves queued to uploading only', () => {
    const started = reduce(withFiles(1), { type: 'start', id: 1 })
    expect(statusOf(started, 1)).toBe('uploading')
    expect(reduce(started, { type: 'start', id: 1 })).toBe(started)
  })

  test('progress is clamped to the file size and ignored when not uploading', () => {
    const started = reduce(withFiles(1), { type: 'start', id: 1 })
    expect(reduce(started, { type: 'progress', id: 1, loaded: 999 }).items[0]?.loaded).toBe(100)
    const idle = withFiles(1)
    expect(reduce(idle, { type: 'progress', id: 1, loaded: 5 })).toBe(idle)
  })

  test('done stores the entry and fills the bar', () => {
    const started = reduce(withFiles(1), { type: 'start', id: 1 })
    const done = reduce(started, { type: 'done', id: 1, entry: entryOf({ id: 9 }) })
    expect(done.items[0]).toMatchObject({ status: 'done', loaded: 100 })
    expect(done.items[0]?.entry?.id).toBe(9)
  })

  test('failed, conflict and aborted come from uploading', () => {
    const started = reduce(withFiles(3), { type: 'start', id: 1 })
    expect(statusOf(reduce(started, { type: 'failed', id: 1, message: 'x' }), 1)).toBe('error')
    expect(statusOf(reduce(started, { type: 'conflict', id: 1 }), 1)).toBe('conflict')
    expect(statusOf(reduce(started, { type: 'aborted', id: 1 }), 1)).toBe('cancelled')
    expect(reduce(started, { type: 'conflict', id: 2 })).toBe(started)
  })

  test('cancel applies to queued, conflict and error items', () => {
    const state = withFiles(1)
    expect(statusOf(reduce(state, { type: 'cancel', id: 1 }), 1)).toBe('cancelled')
    const uploading = reduce(state, { type: 'start', id: 1 })
    expect(reduce(uploading, { type: 'cancel', id: 1 })).toBe(uploading)
  })

  test('retry requeues failed and cancelled items and clears the message', () => {
    const failed = reduce(reduce(withFiles(1), { type: 'start', id: 1 }), { type: 'failed', id: 1, message: 'boom' })
    const retried = reduce(failed, { type: 'retry', id: 1 })
    expect(retried.items[0]).toMatchObject({ status: 'queued', errorMessage: null })
    const done = reduce(reduce(withFiles(1), { type: 'start', id: 1 }), { type: 'done', id: 1, entry: entryOf() })
    expect(reduce(done, { type: 'retry', id: 1 })).toBe(done)
  })

  test('resolve requeues a conflict with the choice', () => {
    const conflict = reduce(reduce(withFiles(1), { type: 'start', id: 1 }), { type: 'conflict', id: 1 })
    const resolved = reduce(conflict, { type: 'resolve', id: 1, choice: 'replace' })
    expect(resolved.items[0]).toMatchObject({ status: 'queued', choice: 'replace' })
  })

  test('clearFinished keeps open items only', () => {
    const state = reduce(withFiles(3), { type: 'start', id: 1 })
    const finished = reduce(reduce(state, { type: 'done', id: 1, entry: entryOf() }), { type: 'cancel', id: 2 })
    expect(reduce(finished, { type: 'clearFinished' }).items.map((item) => item.id)).toEqual([3])
  })
})

const eventArbitrary = (maxId: number): fc.Arbitrary<QueueEvent> => {
  const id = fc.integer({ min: 1, max: maxId })
  const choice = fc.constantFrom<ConflictChoice>('rename', 'replace')
  return fc.oneof(
    fc.record({ type: fc.constant('start' as const), id }),
    fc.record({ type: fc.constant('progress' as const), id, loaded: fc.integer({ min: 0, max: 500 }) }),
    fc.record({ type: fc.constant('done' as const), id, entry: fc.constant(entryOf({ id: 77 })) }),
    fc.record({ type: fc.constant('failed' as const), id, message: fc.constant('x') }),
    fc.record({ type: fc.constant('conflict' as const), id }),
    fc.record({ type: fc.constant('aborted' as const), id }),
    fc.record({ type: fc.constant('cancel' as const), id }),
    fc.record({ type: fc.constant('retry' as const), id }),
    fc.record({ type: fc.constant('resolve' as const), id, choice }),
    fc.record({ type: fc.constant('add' as const), parentId: fc.constant(1), files: fc.constant([file('extra')]) }),
    fc.record({ type: fc.constant('clearFinished' as const) }),
  )
}

describe('reduce properties', () => {
  test('no sequence loses an upload or duplicates an id', () => {
    fc.assert(
      fc.property(fc.array(eventArbitrary(8), { maxLength: 60 }), (events) => {
        let state = withFiles(5)
        for (const event of events) {
          const before = state
          state = reduce(state, event)
          const ids = state.items.map((item) => item.id)
          expect(new Set(ids).size).toBe(ids.length)
          const removed = before.items.filter((item) => !ids.includes(item.id))
          if (event.type === 'clearFinished') expect(removed.every((item) => !isOpen(item))).toBe(true)
          else expect(removed).toHaveLength(0)
        }
      }),
    )
  })

  test('progress never exceeds the size and done items stay done', () => {
    fc.assert(
      fc.property(fc.array(eventArbitrary(8), { maxLength: 60 }), (events) => {
        let state = withFiles(5)
        for (const event of events) {
          const before = state
          state = reduce(state, event)
          for (const item of state.items) {
            expect(item.loaded).toBeLessThanOrEqual(item.size)
            const previous = before.items.find((candidate) => candidate.id === item.id)
            if (previous?.status === 'done') expect(['done']).toContain(item.status)
            if (item.status === 'done') expect(item.errorMessage).toBeNull()
          }
        }
      }),
    )
  })
})
