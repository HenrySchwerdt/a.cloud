import { describe, expect, it } from 'vitest'
import { Rebaser } from './rebase'
import { FakeEngine } from './testing/fakeEngine'
import type { OpEvent } from './types'

type LogEntry = Omit<OpEvent, 'type'>

function random(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

class Client {
  engine = new FakeEngine()
  rebaser: Rebaser
  inbox: OpEvent[] = []
  constructor(readonly user: number) {
    this.rebaser = new Rebaser(this.engine, user)
  }
}

function commandFor(next: () => number, tag: string) {
  const pick = next()
  if (pick < 0.5) return { command: 'append', params: { text: tag } }
  if (pick < 0.75)
    return {
      command: 'insert',
      params: { at: Math.floor(next() * 6), text: tag.toUpperCase() },
    }
  return { command: 'trim', params: { count: 1 + Math.floor(next() * 3) } }
}

function simulate(seed: number, clients: number, steps: number) {
  const next = random(seed)
  const log: LogEntry[] = []
  const all = Array.from({ length: clients }, (_, index) => new Client(index + 1))
  const deliver = (client: Client) => {
    const event = client.inbox.shift()
    if (event) client.rebaser.receive(event)
  }
  const send = (client: Client) => {
    const ops = client.rebaser.unsent(3)
    client.rebaser.markSent(ops.map((op) => op.id))
    for (const op of ops) {
      const entry: LogEntry = {
        seq: log.length + 1,
        baseSeq: 0,
        clientOpId: op.id,
        connection: `c${client.user}`,
        userId: client.user,
        command: op.command,
        params: op.params,
      }
      log.push(entry)
      for (const other of all) other.inbox.push({ type: 'op', ...entry })
    }
  }
  for (let step = 0; step < steps; step += 1) {
    const client = all[Math.floor(next() * all.length)] ?? all[0]
    const roll = next()
    if (roll < 0.4) {
      const { command, params } = commandFor(next, `${client.user}${step % 10}`)
      client.rebaser.local(command, params)
    } else if (roll < 0.65) send(client)
    else deliver(client)
  }
  for (let round = 0; round < 200; round += 1) {
    for (const client of all) {
      send(client)
      while (client.inbox.length) deliver(client)
    }
  }
  return { all, log }
}

function replay(log: LogEntry[]): string {
  const engine = new FakeEngine()
  for (const entry of log) engine.run(entry.command, entry.params, 'remote')
  return engine.text
}

describe('rebase over a server order', () => {
  it('converges to the serial replay of the log under random interleavings', () => {
    for (let seed = 1; seed <= 300; seed += 1) {
      const { all, log } = simulate(seed, 2 + (seed % 3), 120)
      const expected = replay(log)
      for (const client of all) {
        expect(client.engine.text, `seed ${seed} client ${client.user}`).toBe(expected)
        expect(client.rebaser.pending).toHaveLength(0)
        expect(client.rebaser.lastSeq).toBe(log.length)
      }
    }
  })

  it('keeps a local edit on screen while remote ops arrive and orders it after them', () => {
    const a = new Client(1)
    a.rebaser.local('append', { text: 'mine ' })
    a.rebaser.receive({
      type: 'op',
      seq: 1,
      baseSeq: 0,
      clientOpId: 'x',
      connection: 'c2',
      userId: 2,
      command: 'append',
      params: { text: 'theirs ' },
    })
    expect(a.engine.text).toBe('theirs mine ')
    expect(a.rebaser.pending).toHaveLength(1)
  })

  it('removes an acknowledged op from the pending list without running it again', () => {
    const a = new Client(1)
    a.rebaser.local('append', { text: 'abcdef' })
    const op = a.rebaser.local('insert', { at: 6, text: 'Z' })
    if (!op) throw new Error('not run')
    a.rebaser.receive({
      type: 'op',
      seq: 1,
      baseSeq: 0,
      clientOpId: 'x',
      connection: 'c2',
      userId: 2,
      command: 'trim',
      params: { count: 0 },
    })
    expect(a.engine.text).toBe('abcdefZ')
    a.rebaser.receive({
      type: 'op',
      seq: 2,
      baseSeq: 0,
      clientOpId: op.id,
      connection: 'c1',
      userId: 1,
      command: 'insert',
      params: { at: 6, text: 'Z' },
    })
    expect(a.rebaser.pending).toHaveLength(1)
  })

  it('ignores duplicates and reports gaps', () => {
    const a = new Client(1)
    const event = (seq: number): OpEvent => ({
      type: 'op',
      seq,
      baseSeq: 0,
      clientOpId: `r${seq}`,
      connection: 'c2',
      userId: 2,
      command: 'append',
      params: { text: String(seq) },
    })
    expect(a.rebaser.receive(event(1))).toBe('applied')
    expect(a.rebaser.receive(event(1))).toBe('duplicate')
    expect(a.rebaser.receive(event(3))).toBe('gap')
    expect(a.engine.text).toBe('1')
  })
})
