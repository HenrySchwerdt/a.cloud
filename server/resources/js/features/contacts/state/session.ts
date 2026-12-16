import type { ContactChanges, ContactList, LabelCount } from '@/types/api'
import type { ListQuery } from '../data/contactsApi'

export type HistoryEntry = { label: string; tokens: readonly string[] }

export type Meta = { total: number; labels: readonly LabelCount[] }

export type SessionState = {
  revision: number
  meta: Meta | null
  undoStack: readonly HistoryEntry[]
  redoStack: readonly HistoryEntry[]
}

export type SessionPort = {
  list: (query: ListQuery, offset: number, limit: number) => Promise<ContactList>
  undo: (token: string) => Promise<ContactChanges>
}

const HISTORY_LIMIT = 50
const EVERYTHING: ListQuery = { book: null, q: '', label: null }

export class ContactsSession {
  private state: SessionState = { revision: 0, meta: null, undoStack: [], redoStack: [] }
  private readonly listeners = new Set<() => void>()

  constructor(private readonly port: SessionPort) {}

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  getSnapshot = (): SessionState => this.state

  commit(label: string, changes: ContactChanges | readonly ContactChanges[]): void {
    const tokens = (Array.isArray(changes) ? changes : [changes]).map((change) => change.changeId)
    this.set({
      revision: this.state.revision + 1,
      undoStack: [...this.state.undoStack, { label, tokens }].slice(-HISTORY_LIMIT),
      redoStack: [],
    })
    void this.loadMeta()
  }

  touch(): void {
    this.set({ revision: this.state.revision + 1 })
    void this.loadMeta()
  }

  async undo(): Promise<HistoryEntry | null> {
    const entry = this.state.undoStack[this.state.undoStack.length - 1]
    if (!entry) return null
    const tokens = await this.revert(entry)
    this.set({
      revision: this.state.revision + 1,
      undoStack: this.state.undoStack.slice(0, -1),
      redoStack: [...this.state.redoStack, { label: entry.label, tokens }],
    })
    void this.loadMeta()
    return entry
  }

  async redo(): Promise<HistoryEntry | null> {
    const entry = this.state.redoStack[this.state.redoStack.length - 1]
    if (!entry) return null
    const tokens = await this.revert(entry)
    this.set({
      revision: this.state.revision + 1,
      redoStack: this.state.redoStack.slice(0, -1),
      undoStack: [...this.state.undoStack, { label: entry.label, tokens }],
    })
    void this.loadMeta()
    return entry
  }

  private async revert(entry: HistoryEntry): Promise<string[]> {
    const back: string[] = []
    for (const token of [...entry.tokens].reverse()) back.push((await this.port.undo(token)).changeId)
    return back
  }

  async loadMeta(): Promise<void> {
    const list = await this.port.list(EVERYTHING, 0, 1).catch(() => null)
    if (list) this.set({ meta: { total: list.total, labels: list.labels } })
  }

  private set(change: Partial<SessionState>): void {
    this.state = { ...this.state, ...change }
    this.listeners.forEach((listener) => listener())
  }
}
