import fc from 'fast-check'
import { describe, expect, test } from 'vitest'
import { entryOf } from '@/test-utils'
import { fromFileList } from './tree'
import { UploadRunner, type SendOptions, type UploadDeps } from './runner'

type Pending = {
  name: string
  parentId: number
  options: SendOptions
  resolve: () => void
  reject: (reason: string) => void
}

function harness(parallel = 4) {
  const pending: Pending[] = []
  const folders: string[] = []
  let running = 0
  let peak = 0
  const deps: UploadDeps = {
    send: (file, parentId, options) =>
      new Promise((resolve, reject) => {
        running += 1
        peak = Math.max(peak, running)
        const finish = () => {
          running -= 1
        }
        pending.push({
          name: file.name,
          parentId,
          options,
          resolve: () => {
            finish()
            resolve(entryOf())
          },
          reject: (reason) => {
            finish()
            reject(reason)
          },
        })
        options.signal.addEventListener('abort', () => {
          finish()
          reject(new DOMException('aborted', 'AbortError'))
        })
      }),
    ensureFolder: async (parentId, name) => {
      folders.push(`${parentId}/${name}`)
      return 1000 + folders.length
    },
    isConflict: (failure) => failure === 'conflict',
    messageOf: (failure) => String(failure),
    isAbort: (failure) => failure instanceof DOMException,
  }
  return { runner: new UploadRunner(deps, parallel), pending, folders, peak: () => peak }
}

const noDirs: string[] = []
const files = (count: number) => Array.from({ length: count }, (_, index) => ({ file: new File(['x'], `f${index}.txt`), dirs: noDirs }))
const flush = async () => {
  for (let turn = 0; turn < 12; turn += 1) await Promise.resolve()
}

describe('UploadRunner', () => {
  test('runs at most four uploads at a time in order', async () => {
    const { runner, pending } = harness()
    runner.add(files(6), 1)
    await flush()
    expect(pending.map((item) => item.name)).toEqual(['f0.txt', 'f1.txt', 'f2.txt', 'f3.txt'])
    pending[0]?.resolve()
    await flush()
    expect(pending).toHaveLength(5)
    expect(runner.getSnapshot().filter((item) => item.status === 'uploading')).toHaveLength(4)
  })

  test('reports progress and notifies when a file finished', async () => {
    const { runner, pending } = harness()
    const finished: number[] = []
    runner.onFinished((parent) => finished.push(parent))
    runner.add(files(1), 7)
    await flush()
    pending[0]?.options.onProgress(1)
    expect(runner.getSnapshot()[0]?.loaded).toBe(1)
    pending[0]?.resolve()
    await flush()
    expect(runner.getSnapshot()[0]?.status).toBe('done')
    expect(finished).toEqual([7])
  })

  test('cancelling an upload aborts it and frees the slot', async () => {
    const { runner, pending } = harness(1)
    runner.add(files(2), 1)
    await flush()
    runner.cancel(1)
    await flush()
    expect(runner.getSnapshot()[0]?.status).toBe('cancelled')
    expect(pending).toHaveLength(2)
  })

  test('failed uploads retry and conflicts wait for a choice', async () => {
    const { runner, pending } = harness()
    runner.add(files(2), 1)
    await flush()
    pending[0]?.reject('boom')
    pending[1]?.reject('conflict')
    await flush()
    expect(runner.getSnapshot().map((item) => item.status)).toEqual(['error', 'conflict'])
    runner.retry(1)
    runner.resolveConflict(2, 'replace')
    await flush()
    expect(pending).toHaveLength(4)
    expect(pending[3]?.options.onConflict).toBe('replace')
  })

  test('creates each folder of a tree once', async () => {
    const { runner, pending, folders } = harness()
    runner.add(
      [
        { file: new File(['a'], 'a.txt'), dirs: ['photos'] },
        { file: new File(['b'], 'b.txt'), dirs: ['photos'] },
        { file: new File(['c'], 'c.txt'), dirs: ['photos', 'raw'] },
      ],
      5,
    )
    await flush()
    expect(folders).toEqual(['5/photos', '1001/raw'])
    expect(pending.map((item) => item.parentId)).toEqual([1001, 1001, 1002])
  })

  test('every upload ends in a terminal state however the sends settle', async () => {
    const outcome = fc.constantFrom('resolve', 'fail', 'conflict', 'cancel')
    await fc.assert(
      fc.asyncProperty(fc.array(outcome, { minLength: 1, maxLength: 14 }), async (outcomes) => {
        const { runner, pending, peak } = harness()
        runner.add(files(outcomes.length), 1)
        let cursor = 0
        for (let guard = 0; guard < 200 && cursor < outcomes.length; guard += 1) {
          await flush()
          const next = pending[cursor]
          const choice = outcomes[cursor]
          if (!next || !choice) continue
          cursor += 1
          if (choice === 'resolve') next.resolve()
          else if (choice === 'fail') next.reject('x')
          else if (choice === 'conflict') next.reject('conflict')
          else runner.cancel(cursor)
        }
        await flush()
        for (const item of runner.getSnapshot()) {
          if (item.status === 'conflict') runner.cancel(item.id)
        }
        await flush()
        const states = runner.getSnapshot().map((item) => item.status)
        expect(states).toHaveLength(outcomes.length)
        expect(states.every((status) => status === 'done' || status === 'error' || status === 'cancelled')).toBe(true)
        expect(peak()).toBeLessThanOrEqual(4)
      }),
    )
  })
})

describe('fromFileList', () => {
  test('derives folders from the relative path', () => {
    const file = new File(['x'], 'a.txt')
    Object.defineProperty(file, 'webkitRelativePath', { value: 'trip/day1/a.txt' })
    expect(fromFileList([file])[0]?.dirs).toEqual(['trip', 'day1'])
    expect(fromFileList([new File(['x'], 'b.txt')])[0]?.dirs).toEqual([])
  })
})
