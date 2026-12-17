import { router } from '@inertiajs/react'
import type { CreateChatRoom, ShareFileToChat, SetChatNotifications, SetChatRole, UpdateChatRoom, EditChatMessage, InviteChatMember, ReactChatMessage, ReadChatRoom, SendChatMessage } from '@/types/api'

const keep = { preserveScroll: true, preserveState: true, only: ['chat'] }

export function roomPath(room: string): string {
  return `/chat/${enc(room)}`
}

const enc = encodeURIComponent

type Done = { onSuccess?: () => void; onError?: () => void; onFinish?: () => void }

export const chatActions = {
  send: (room: string, body: SendChatMessage, done: Done = {}) => router.post(`/chat/rooms/${enc(room)}/messages`, body, { ...keep, ...done }),
  edit: (room: string, event: string, body: EditChatMessage, done: Done = {}) => router.put(`/chat/rooms/${enc(room)}/messages/${enc(event)}`, body, { ...keep, ...done }),
  remove: (room: string, event: string) => router.delete(`/chat/rooms/${enc(room)}/messages/${enc(event)}`, keep),
  react: (room: string, event: string, body: ReactChatMessage) => router.post(`/chat/rooms/${enc(room)}/messages/${enc(event)}/reactions`, body, keep),
  read: (room: string, body: ReadChatRoom) => router.post(`/chat/rooms/${enc(room)}/read`, body, keep),
  invite: (room: string, body: InviteChatMember, done: Done = {}) => router.post(`/chat/rooms/${enc(room)}/members`, body, { ...keep, ...done }),
  join: (room: string) => router.post(`/chat/rooms/${enc(room)}/join`, {}, { preserveScroll: true }),
  leave: (room: string) => router.post(`/chat/rooms/${enc(room)}/leave`, {}),
  create: (body: CreateChatRoom, done: Done = {}) => router.post('/chat/rooms', { ...body }, done),
  openThread: (room: string, event: string | null) => router.get(roomPath(room), event ? { thread: event } : {}, { ...keep }),
  reload: () => router.reload({ only: ['chat'] }),
  shareFile: (room: string, body: ShareFileToChat, done: Done = {}) => router.post(`/chat/rooms/${enc(room)}/files`, body, { ...keep, ...done }),
  search: (room: string, q: string) => router.get(roomPath(room), { q }, { ...keep }),
  history: (room: string, query: { window?: number; around?: string; since?: number }, done: Done = {}) => router.get(roomPath(room), query, { ...keep, ...done }),
  update: (room: string, body: UpdateChatRoom, done: Done = {}) => router.put(`/chat/rooms/${enc(room)}`, body, { ...keep, ...done }),
  setRole: (room: string, username: string, body: SetChatRole) => router.put(`/chat/rooms/${enc(room)}/members/${enc(username)}`, body, keep),
  kick: (room: string, username: string) => router.delete(`/chat/rooms/${enc(room)}/members/${enc(username)}`, keep),
  ban: (room: string, username: string) => router.post(`/chat/rooms/${enc(room)}/bans/${enc(username)}`, {}, keep),
  unban: (room: string, username: string) => router.delete(`/chat/rooms/${enc(room)}/bans/${enc(username)}`, keep),
  notifications: (room: string, body: SetChatNotifications) => router.put(`/chat/rooms/${enc(room)}/notifications`, body, keep),
}

export const mediaPath = (id: string): string => `/chat/media/${enc(id)}`

export const thumbnailPath = (id: string, size: 256 | 1024): string => `/chat/media/${enc(id)}/thumbnail?size=${size}`
