import { call } from '@/http/client'
import { openCollabStream } from '@/http/collabStream'
import type { Transport } from './types'

export const httpTransport: Transport = {
  open: openCollabStream,
  post: (url, body) => call<unknown>('post', url, body),
}
