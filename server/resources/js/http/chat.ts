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
  upload: (file: File, onProgress: (percent: number) => void): Promise<ChatUpload> =>
    new Promise((resolve, reject) => {
      const request = new XMLHttpRequest()
      request.open('POST', withQuery('/chat/uploads', { name: file.name, mime: file.type || 'application/octet-stream' }))
      request.setRequestHeader('Accept', 'application/json')
      request.setRequestHeader('Content-Type', file.type || 'application/octet-stream')
      const token = xsrf()
      if (token) request.setRequestHeader('X-XSRF-TOKEN', token)
      request.upload.onprogress = (event) => onProgress(event.lengthComputable ? Math.round((event.loaded / event.total) * 100) : 0)
      request.onload = () => (request.status >= 200 && request.status < 300 ? resolve(JSON.parse(request.responseText)) : reject(new Error(`HTTP ${request.status}`)))
      request.onerror = () => reject(new Error('network'))
      request.send(file)
    }),
}

export function openChatStream(onChange: () => void, onOpen: (open: boolean) => void = () => undefined): () => void {
  const source = new EventSource('/chat/events')
  source.addEventListener('update', () => onChange())
  source.onopen = () => onOpen(true)
  source.onerror = () => onOpen(false)
  return () => source.close()
}
