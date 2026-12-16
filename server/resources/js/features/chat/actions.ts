import { router } from '@inertiajs/react'
import type { CreateChatRoom, EditChatMessage, InviteChatMember, ReactChatMessage, ReadChatRoom, SendChatMessage } from '@/types/api'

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
}

export const mediaPath = (id: string): string => `/chat/media/${enc(id)}`
