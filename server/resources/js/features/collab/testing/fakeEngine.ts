import type { EngineHost, Origin } from '../types'

export type FakeParams = { text?: string; at?: number; count?: number }

function read(params: unknown): FakeParams {
  if (typeof params !== 'object' || params === null) return {}
  const found: FakeParams = {}
  if ('text' in params && typeof params.text === 'string') found.text = params.text
  if ('at' in params && typeof params.at === 'number') found.at = params.at
  if ('count' in params && typeof params.count === 'number') found.count = params.count
  return found
}

export class FakeEngine implements EngineHost {
  text = ''
  private stack: string[] = []
  private redone: string[] = []

  run(command: string, params: unknown, origin: Origin = 'local'): boolean {
    const p = read(params)
    const before = this.text
    const next = this.compute(command, before, p)
    if (next === null) return false
    this.text = next
    if (origin === 'local' && next !== before) {
      this.stack.push(before)
      this.redone = []
    }
    return true
  }

  private compute(command: string, before: string, p: FakeParams): string | null {
    if (command === 'append') return before + (p.text ?? '')
    if (command === 'insert') {
      const at = p.at ?? 0
      return at > before.length ? null : before.slice(0, at) + (p.text ?? '') + before.slice(at)
    }
    if (command === 'trim') {
      const count = p.count ?? 0
      return count > before.length ? null : before.slice(0, before.length - count)
    }
    return null
  }

  undo(): void {
    const previous = this.stack.pop()
    if (previous === undefined) return
    this.redone.push(this.text)
    this.text = previous
  }

  redo(): void {
    const next = this.redone.pop()
    if (next === undefined) return
    this.stack.push(this.text)
    this.text = next
  }

  historyDepth(): number {
    return this.stack.length
  }
}
