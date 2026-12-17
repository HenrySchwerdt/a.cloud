import { call } from '@/http/client'
import { acquireLock, openCollabStream, releaseLock, replayCheckpoint } from '@/http/collabStream'
import type { Transport } from './types'

export const httpTransport: Transport = {
  open: openCollabStream,
  post: (url, body) => call<unknown>('post', url, body),
  checkpoint: replayCheckpoint,
  lock: { acquire: acquireLock, release: releaseLock },
}
