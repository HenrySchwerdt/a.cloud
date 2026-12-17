import type { CollabEvent, CollabParticipant, Focus } from '@/types/api'

export type Origin = 'local' | 'remote'

export type EngineHost = {
  run: (command: string, params: unknown, origin?: Origin) => boolean
  undo: () => void
  redo: () => void
  historyDepth: () => number
}

export type CollabStatus = 'connecting' | 'live' | 'offline' | 'view' | 'revoked' | 'reset'

export type Permission = 'view' | 'edit'

export type OpEvent = Extract<CollabEvent, { type: 'op' }>

export type CollabSnapshot = {
  status: CollabStatus
  permission: Permission
  you: CollabParticipant | null
  roster: CollabParticipant[]
  pending: number
  head: number
}

export type PendingOp = {
  id: string
  command: string
  params: unknown
  baseSeq: number
  applied: boolean
  sent: boolean
}

export type Transport = {
  open: (url: string, signal: AbortSignal, onEvent: (event: CollabEvent) => void) => Promise<void>
  post: (url: string, body: unknown) => Promise<unknown>
}

export type Timers = {
  later: (run: () => void, ms: number) => () => void
}

export type FocusInput = Focus | null
