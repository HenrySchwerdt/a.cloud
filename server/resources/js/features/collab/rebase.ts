import type { EngineHost, OpEvent, PendingOp } from './types'

export type Received = 'ack' | 'applied' | 'duplicate' | 'gap'

function attempt(host: EngineHost, command: string, params: unknown, origin: 'local' | 'remote'): boolean {
  try {
    return host.run(command, params, origin)
  } catch {
    return false
  }
}

let counter = 0

export function newOpId(): string {
  counter += 1
  const random = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
  return `${random}-${counter}`
}

export class Rebaser {
  lastSeq = 0
  pending: PendingOp[] = []

  constructor(
    private readonly host: EngineHost,
    private readonly userId: number,
    private readonly makeId: () => string = newOpId,
  ) {}

  local(command: string, params: unknown): PendingOp | null {
    const before = this.host.historyDepth()
    if (!attempt(this.host, command, params, 'local')) return null
    const op: PendingOp = {
      id: this.makeId(),
      command,
      params,
      baseSeq: this.lastSeq,
      applied: this.host.historyDepth() > before,
      sent: false,
    }
    this.pending.push(op)
    return op
  }

  unsent(limit: number): PendingOp[] {
    return this.pending.filter((op) => !op.sent).slice(0, limit)
  }

  markSent(ids: readonly string[]): void {
    for (const op of this.pending) if (ids.includes(op.id)) op.sent = true
  }

  markAllUnsent(): void {
    for (const op of this.pending) op.sent = false
  }

  receive(event: OpEvent): Received {
    if (event.seq <= this.lastSeq) return 'duplicate'
    if (event.seq !== this.lastSeq + 1) return 'gap'
    this.lastSeq = event.seq
    const own = event.userId === this.userId ? this.pending.findIndex((op) => op.id === event.clientOpId) : -1
    if (own >= 0) {
      this.pending.splice(own, 1)
      return 'ack'
    }
    this.rebaseOver(event)
    return 'applied'
  }

  private rebaseOver(event: OpEvent): void {
    for (let index = this.pending.length - 1; index >= 0; index -= 1) {
      if (this.pending[index]?.applied) this.host.undo()
    }
    attempt(this.host, event.command, event.params, 'remote')
    for (const op of this.pending) {
      const before = this.host.historyDepth()
      const ok = attempt(this.host, op.command, op.params, 'local')
      op.applied = ok && this.host.historyDepth() > before
    }
  }
}
