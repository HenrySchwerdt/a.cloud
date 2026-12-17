import { BytesFailure, getBytes, putBytes } from '@/http/bytes'
import type { OfficePort, SaveOutcome } from '../port/types'

export type BytesChange = { bytes: () => Promise<Uint8Array<ArrayBuffer>> }

function outcomeOf(cause: unknown): SaveOutcome {
  const status = cause instanceof BytesFailure ? cause.status : 0
  if (status === 409) return { kind: 'conflict' }
  if (status === 423) return { kind: 'blocked', reason: 'locked' }
  if (status === 403) return { kind: 'blocked', reason: 'viewer' }
  if (status === 413) return { kind: 'blocked', reason: 'too_large' }
  if (status === 422) return { kind: 'blocked', reason: 'rejected' }
  return { kind: 'failed' }
}

function revisionOf(text: string): string {
  const saved: { revision: string } = JSON.parse(text)
  return saved.revision
}

export function createBytesPort(fileId: number): OfficePort<Uint8Array, BytesChange> {
  return {
    loadModel: () => getBytes(`/files/${fileId}/content`),
    save: async ({ revision, change, isCheckpoint }) => {
      try {
        const url = `/office/${fileId}/bytes?revision=${encodeURIComponent(revision)}&checkpoint=${isCheckpoint ? 1 : 0}`
        const body = new Blob([await change.bytes()])
        return { kind: 'saved', revision: revisionOf(await putBytes(url, body)) }
      } catch (cause) {
        return outcomeOf(cause)
      }
    },
  }
}
