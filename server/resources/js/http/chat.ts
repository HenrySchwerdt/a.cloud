import type { ChatCallJoin, ChatUpload, FileEntry, TypingChatRoom } from '@/types/api'
import { call } from './client'
import { withQuery } from './url'

function xsrf(): string | null {
  const match = document.cookie.split('; ').find((part) => part.startsWith('XSRF-TOKEN='))
  return match ? decodeURIComponent(match.slice('XSRF-TOKEN='.length)) : null
}

export const chatApi = {
  typing: (room: string, body: TypingChatRoom) => call<null>('put', `/chat/rooms/${encodeURIComponent(room)}/typing`, body),
  join: (room: string) => call<ChatCallJoin>('post', `/chat/rooms/${encodeURIComponent(room)}/call`),
  leave: (room: string, identity: string) =>
    fetch(`/chat/rooms/${encodeURIComponent(room)}/call`, { method: 'DELETE', headers: { 'x-chat-device': identity.slice(identity.lastIndexOf(':') + 1), ...(xsrf() ? { 'X-XSRF-TOKEN': xsrf() ?? '' } : {}) }, credentials: 'same-origin' }).then(() => undefined),
  save: (media: string, folderId: number) => call<FileEntry>('post', `/chat/media/${encodeURIComponent(media)}/save`, { folderId }),
  upload: async (file: File): Promise<ChatUpload> => {
    const headers: Record<string, string> = { Accept: 'application/json', 'Content-Type': file.type || 'application/octet-stream' }
    const token = xsrf()
    if (token) headers['X-XSRF-TOKEN'] = token
    const response = await fetch(withQuery('/chat/uploads', { name: file.name, mime: file.type || 'application/octet-stream' }), { method: 'POST', headers, body: file, credentials: 'same-origin' })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    return response.json()
  },
}

export function openChatStream(onChange: () => void): () => void {
  const source = new EventSource('/chat/events')
  source.addEventListener('update', () => onChange())
  return () => source.close()
}
