import type { WikiAttachment } from '@/types/api'
import { withQuery } from './url'
import { UploadFailure } from './upload'

function readCookie(name: string): string | null {
  const match = document.cookie.split('; ').find((part) => part.startsWith(`${name}=`))
  return match ? decodeURIComponent(match.slice(name.length + 1)) : null
}

export function sendAttachment(file: File, pageId: number): Promise<WikiAttachment> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest()
    request.open('POST', withQuery(`/wiki/pages/${pageId}/attachments`, { name: file.name }))
    const token = readCookie('XSRF-TOKEN')
    if (token) request.setRequestHeader('X-XSRF-TOKEN', token)
    request.setRequestHeader('Content-Type', file.type || 'application/octet-stream')
    request.setRequestHeader('Accept', 'application/json')
    request.onload = () => {
      if (request.status >= 200 && request.status < 300) resolve(JSON.parse(request.responseText))
      else reject(new UploadFailure(request.status, 'http_error', request.statusText || `HTTP ${request.status}`))
    }
    request.onerror = () => reject(new UploadFailure(0, 'network', 'Network error'))
    request.send(file)
  })
}
