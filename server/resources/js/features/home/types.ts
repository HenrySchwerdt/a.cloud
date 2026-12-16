import type { FileEntry } from '@/types/api'

export type HomeEvent = {
  id: string
  title: string
  startMs: number
  endMs: number
  allDay: boolean
  location: string
  joinUrl: string | null
  color: string
}

export type HomeEvents = { day: 'today' | 'tomorrow'; items: HomeEvent[] }

export type WaitingItem =
  | { kind: 'invitation'; id: string; eventId: string; title: string; startMs: number; organizer: string }
  | { kind: 'shared'; id: string; fileId: number; name: string; by: string; at: number; isDir: boolean }
  | { kind: 'notice'; id: string; noticeKind: string; details: Record<string, string>; at: number }
  | { kind: 'storage'; id: string; usedBytes: number; quotaBytes: number }

export type AdminNote = { kind: 'backup_old' | 'update_available' | 'storage_low'; details: Record<string, string> }

export type HomeView = {
  events?: HomeEvents
  waiting?: WaitingItem[]
  recent?: FileEntry[]
  notes?: AdminNote[]
}
