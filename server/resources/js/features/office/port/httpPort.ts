import { HttpFailure, call } from '@/http/client'
import type { OfficePort, SaveOutcome } from './types'
import type { SavedOfficeWire } from '../pageProps'
import { encodeBody } from './encodeBody'

function outcomeOf(cause: unknown): SaveOutcome {
  if (!(cause instanceof HttpFailure)) return { kind: 'failed' }
  if (cause.code === 'busy') return { kind: 'failed' }
  if (cause.code === 'too_large') return { kind: 'blocked', reason: 'too_large' }
  if (cause.code === 'unknown_reference' || cause.code === 'unreadable_file') return { kind: 'blocked', reason: 'rejected' }
  if (cause.code === 'read_only' || cause.code === 'viewer' || cause.status === 403) return { kind: 'blocked', reason: 'viewer' }
  if (cause.status === 409) return { kind: 'conflict' }
  if (cause.status === 423) return { kind: 'blocked', reason: 'locked' }
  return { kind: 'failed' }
}

export function createHttpPort<Model, Change>(fileId: number, body: (change: Change) => unknown, patch = false, onSaved?: (saved: SavedOfficeWire) => void): OfficePort<Model, Change> {
  return {
    loadModel: () => call<Model>('get', `/office/${fileId}/model`),
    save: async ({ revision, change, isCheckpoint }) => {
      try {
        const encoded = await encodeBody({ revision, isCheckpoint, ...(patch ? { patch: body(change) } : { model: body(change) }) })
        const saved = await call<SavedOfficeWire>(patch ? 'patch' : 'put', `/office/${fileId}`, encoded.data, undefined, encoded.headers)
        onSaved?.(saved)
        return { kind: 'saved', revision: saved.revision }
      } catch (cause) {
        return outcomeOf(cause)
      }
    },
  }
}
