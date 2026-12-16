import { HttpFailure, call } from '@/http/client'
import type { OfficePort, SaveOutcome } from './types'
import type { SavedOfficeWire } from '../pageProps'

function outcomeOf(cause: unknown): SaveOutcome {
  if (!(cause instanceof HttpFailure)) return { kind: 'failed' }
  if (cause.status === 409) return { kind: 'conflict' }
  if (cause.status === 423) return { kind: 'blocked', reason: 'locked' }
  if (cause.status === 403) return { kind: 'blocked', reason: 'viewer' }
  return { kind: 'failed' }
}

export function createHttpPort<Model, Change>(fileId: number, body: (change: Change) => unknown): OfficePort<Model, Change> {
  return {
    loadModel: () => call<Model>('get', `/office/${fileId}/model`),
    save: async ({ revision, change, isCheckpoint }) => {
      try {
        const saved = await call<SavedOfficeWire>('put', `/office/${fileId}`, { revision, isCheckpoint, model: body(change) })
        return { kind: 'saved', revision: saved.revision }
      } catch (cause) {
        return outcomeOf(cause)
      }
    },
  }
}
