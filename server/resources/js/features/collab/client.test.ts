import { describe, expect, it } from 'vitest'
import { HttpFailure } from '@/http/client'
import type { CollabEvent, CollabParticipant, SubmitOps } from '@/types/api'
import { CollabClient } from './client'
import { FakeEngine } from './testing/fakeEngine'
import type { Timers, Transport } from './types'

class Clock implements Timers {
  jobs: { run: () => void; ms: number }[] = []
  later = (run: () => void, ms: number) => {
    const job = { run, ms }
    this.jobs.push(job)
    return () => {
      this.jobs = this.jobs.filter((entry) => entry !== job)
    }
  }
  fire() {
    const due = this.jobs
    this.jobs = []
    for (const job of due) job.run()
  }
}

class Server {
  log: Extract<CollabEvent, { type: 'op' }>[] = []
  streams: {
    user: number
    connection: string
    send: (event: CollabEvent) => void
  }[] = []
  online = true
  count = 0
  permission: 'view' | 'edit' = 'edit'

  transport(user: number): Transport {
    return {
      open: (url, signal, onEvent) =>
        new Promise<void>((resolve, reject) => {
          if (!this.online) return reject(new HttpFailure(0, 'network', 'down'))
          this.count += 1
          const connection = `c${this.count}`
          const since = Number(new URL(url, 'http://x').searchParams.get('since') ?? 0)
          const you: CollabParticipant = {
            userId: user,
            connection,
            name: `u${user}`,
            color: '#000',
            avatar: null,
            permission: this.permission,
            focus: null,
          }
          const stream = { user, connection, send: onEvent }
          this.streams.push(stream)
          signal.addEventListener('abort', () => {
            this.streams = this.streams.filter((entry) => entry !== stream)
            resolve()
          })
          onEvent({
            type: 'hello',
            epoch: 1,
            head: this.log.length,
            baseSeq: 0,
            permission: this.permission,
            you,
            roster: [you],
          })
          for (const op of this.log.filter((entry) => entry.seq > since)) onEvent(op)
        }),
      post: (_url, body) => {
        const submit: SubmitOps = JSON.parse(JSON.stringify(body))
        if (!this.online) return Promise.reject(new HttpFailure(0, 'network', 'down'))
        for (const op of submit.ops) {
          if (this.log.some((entry) => entry.userId === user && entry.clientOpId === op.clientOpId)) continue
          const entry = {
            type: 'op' as const,
            seq: this.log.length + 1,
            clientOpId: op.clientOpId,
            baseSeq: op.baseSeq,
            connection: submit.connection,
            userId: user,
            command: op.command,
            params: op.params,
          }
          this.log.push(entry)
          for (const stream of this.streams) stream.send(entry)
        }
        return Promise.resolve({})
      },
    }
  }
}

function make(server: Server, user: number, clock: Clock) {
  const engine = new FakeEngine()
  const client = new CollabClient({
    fileId: 1,
    revision: 'r',
    userId: user,
    host: engine,
    transport: server.transport(user),
    timers: clock,
  })
  return { engine, client }
}

function first(server: Server) {
  const stream = server.streams[0]
  if (!stream) throw new Error('no stream')
  return stream
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0))

describe('CollabClient', () => {
  it('converges two clients through the server', async () => {
    const server = new Server()
    const clock = new Clock()
    const a = make(server, 1, clock)
    const b = make(server, 2, clock)
    a.client.start()
    b.client.start()
    a.client.submit('append', { text: 'A' })
    b.client.submit('append', { text: 'B' })
    a.client.submit('append', { text: 'a' })
    await settle()
    await settle()
    expect(a.engine.text).toBe(b.engine.text)
    expect(a.engine.text).toHaveLength(3)
    expect(a.client.getSnapshot().pending).toBe(0)
    expect(a.client.getSnapshot().roster.length).toBeGreaterThan(0)
  })

  it('keeps changes while offline and sends them after reconnecting with since', async () => {
    const server = new Server()
    const clock = new Clock()
    const a = make(server, 1, clock)
    a.client.start()
    await settle()
    server.online = false
    server.streams.forEach((stream) => stream.send({ type: 'left', connection: stream.connection }))
    a.client.submit('append', { text: 'x' })
    a.client.submit('append', { text: 'y' })
    await settle()
    expect(server.log).toHaveLength(0)
    server.online = true
    clock.fire()
    await settle()
    expect(server.log.map((op) => op.params)).toEqual([{ text: 'x' }, { text: 'y' }])
    expect(a.client.getSnapshot().pending).toBe(0)
  })

  it('goes offline when the stream cannot open and recovers when the timer fires', async () => {
    const server = new Server()
    const clock = new Clock()
    server.online = false
    const a = make(server, 1, clock)
    a.client.start()
    await settle()
    expect(a.client.getSnapshot().status).toBe('offline')
    a.client.submit('append', { text: 'q' })
    expect(a.client.getSnapshot().pending).toBe(1)
    server.online = true
    clock.fire()
    await settle()
    expect(a.client.getSnapshot().status).toBe('live')
    expect(a.client.getSnapshot().pending).toBe(0)
    expect(server.log).toHaveLength(1)
  })

  it('refuses edits when the role is view and shows revocation', async () => {
    const server = new Server()
    const clock = new Clock()
    const a = make(server, 1, clock)
    a.client.start()
    await settle()
    first(server).send({ type: 'role', permission: 'view' })
    expect(a.client.submit('append', { text: 'no' })).toBe(false)
    expect(a.client.getSnapshot().status).toBe('view')
    first(server).send({ type: 'revoked' })
    expect(a.client.getSnapshot().status).toBe('revoked')
  })

  it('reports a reset and stops reconnecting', async () => {
    const server = new Server()
    const clock = new Clock()
    const a = make(server, 1, clock)
    a.client.start()
    await settle()
    first(server).send({ type: 'reset', epoch: 2, reason: 'external_write' })
    expect(a.client.getSnapshot().status).toBe('reset')
    expect(a.client.submit('append', { text: 'z' })).toBe(false)
    expect(clock.jobs).toHaveLength(0)
  })
})
