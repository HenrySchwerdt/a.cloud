import { later } from '@/ui/timers'
import { HttpFailure } from '@/http/client'
import type { CollabEvent, Focus, SubmitOp } from '@/types/api'
import { Rebaser } from './rebase'
import type { CollabSnapshot, EngineHost, Timers, Transport } from './types'

const BATCH = 100
const BACKOFF = [500, 1000, 2000, 5000, 10000, 15000]
const RETRY_POST_MS = 1000
const FOCUS_MS = 100

export type CollabOptions = {
  fileId: number
  revision: string
  userId: number
  host: EngineHost
  transport: Transport
  timers?: Timers
  onSnapshotDue?: (upToSeq: number) => void
  onChange?: () => void
}

const realTimers: Timers = { later }

export class CollabClient {
  private readonly rebaser: Rebaser
  private readonly timers: Timers
  private readonly listeners = new Set<() => void>()
  private control: AbortController | null = null
  private epoch: number | null = null
  private connection = ''
  private inflight = false
  private stopped = false
  private attempts = 0
  private cancelRetry: (() => void) | null = null
  private cancelFocus: (() => void) | null = null
  private state: CollabSnapshot = {
    status: 'connecting',
    permission: 'edit',
    you: null,
    roster: [],
    pending: 0,
    head: 0,
  }

  constructor(private readonly options: CollabOptions) {
    this.rebaser = new Rebaser(options.host, options.userId)
    this.timers = options.timers ?? realTimers
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  getSnapshot = (): CollabSnapshot => this.state

  start(): void {
    this.stopped = false
    void this.connect()
  }

  stop(): void {
    this.stopped = true
    this.control?.abort()
    this.cancelRetry?.()
    this.cancelFocus?.()
  }

  reconnectNow(): void {
    if (this.stopped || this.state.status === 'live' || this.isTerminal()) return
    this.cancelRetry?.()
    this.attempts = 0
    void this.connect()
  }

  submit(command: string, params: unknown): boolean {
    if (this.state.permission === 'view' || this.isTerminal()) return false
    const op = this.rebaser.local(command, params)
    if (!op) return false
    this.publish({})
    this.flush()
    return true
  }

  setFocus(focus: Focus | null): void {
    this.cancelFocus?.()
    this.cancelFocus = this.timers.later(() => {
      if (this.state.status !== 'live' && this.state.status !== 'view') return
      void this.options.transport
        .post(`/editing/${this.options.fileId}/presence`, {
          connection: this.connection,
          focus,
        })
        .catch(() => undefined)
    }, FOCUS_MS)
  }

  takePending(): { command: string; params: unknown }[] {
    return this.rebaser.pending.map(({ command, params }) => ({
      command,
      params,
    }))
  }

  private isTerminal(): boolean {
    return this.state.status === 'revoked' || this.state.status === 'reset'
  }

  private publish(patch: Partial<CollabSnapshot>): void {
    this.state = {
      ...this.state,
      ...patch,
      pending: this.rebaser.pending.length,
      head: this.rebaser.lastSeq,
    }
    for (const listener of this.listeners) listener()
    this.options.onChange?.()
  }

  private url(): string {
    const base = `/editing/${this.options.fileId}/stream`
    if (this.epoch === null) return `${base}?revision=${encodeURIComponent(this.options.revision)}`
    return `${base}?since=${this.rebaser.lastSeq}&epoch=${this.epoch}`
  }

  private async connect(): Promise<void> {
    this.control?.abort()
    const control = new AbortController()
    this.control = control
    if (!this.isTerminal()) this.publish({ status: this.attempts > 0 ? 'offline' : 'connecting' })
    try {
      await this.options.transport.open(this.url(), control.signal, (event) => this.handle(event))
    } catch (cause) {
      if (cause instanceof HttpFailure && cause.status === 404) this.publish({ status: 'revoked' })
    }
    if (this.stopped || control !== this.control || this.isTerminal()) return
    this.publish({ status: 'offline' })
    const wait = BACKOFF[Math.min(this.attempts, BACKOFF.length - 1)] ?? 15000
    this.attempts += 1
    this.cancelRetry = this.timers.later(() => void this.connect(), wait)
  }

  private handle(event: CollabEvent): void {
    switch (event.type) {
      case 'hello':
        return this.hello(event)
      case 'op':
        if (this.rebaser.receive(event) === 'gap') this.control?.abort()
        this.publish({})
        return this.flush()
      case 'presence':
        return this.publish({
          roster: [...this.state.roster.filter((p) => p.connection !== event.participant.connection), event.participant],
        })
      case 'left':
        return this.publish({
          roster: this.state.roster.filter((p) => p.connection !== event.connection),
        })
      case 'role':
        this.publish({
          permission: event.permission,
          status: event.permission === 'view' ? 'view' : 'live',
        })
        return this.flush()
      case 'revoked':
        return this.publish({ status: 'revoked' })
      case 'reset':
        return this.publish({ status: 'reset' })
      case 'snapshot_due':
        return this.options.onSnapshotDue?.(event.upToSeq)
      case 'throttled':
        return undefined
    }
  }

  private hello(event: Extract<CollabEvent, { type: 'hello' }>): void {
    if (this.epoch === null) this.rebaser.lastSeq = event.baseSeq
    this.epoch = event.epoch
    this.connection = event.you.connection
    this.attempts = 0
    this.inflight = false
    this.rebaser.markAllUnsent()
    this.publish({
      status: event.permission === 'view' ? 'view' : 'live',
      permission: event.permission,
      you: event.you,
      roster: event.roster,
    })
    this.flush()
  }

  private flush(): void {
    if (this.inflight || this.epoch === null || (this.state.status !== 'live' && this.state.status !== 'view')) return
    if (this.state.permission === 'view') return
    const ops = this.rebaser.unsent(BATCH)
    if (!ops.length) return
    const body = {
      connection: this.connection,
      epoch: this.epoch,
      ops: ops.map(
        (op): SubmitOp => ({
          clientOpId: op.id,
          baseSeq: op.baseSeq,
          command: op.command,
          params: op.params,
        }),
      ),
    }
    this.inflight = true
    this.rebaser.markSent(ops.map((op) => op.id))
    this.options.transport
      .post(`/editing/${this.options.fileId}/ops`, body)
      .then(() => {
        this.inflight = false
        this.flush()
      })
      .catch((cause: unknown) =>
        this.postFailed(
          cause,
          ops.map((op) => op.id),
        ),
      )
  }

  private postFailed(cause: unknown, ids: string[]): void {
    this.inflight = false
    for (const op of this.rebaser.pending) if (ids.includes(op.id)) op.sent = false
    const status = cause instanceof HttpFailure ? cause.status : 0
    if (status === 409) this.publish({ status: 'reset' })
    else if (status === 404) this.publish({ status: 'revoked' })
    else if (status === 403) this.publish({ status: 'view', permission: 'view' })
    else this.cancelRetry = this.timers.later(() => this.flush(), RETRY_POST_MS)
  }
}
