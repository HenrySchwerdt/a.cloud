import { renderToStaticMarkup } from 'react-dom/server'
import { http } from '@inertiajs/react'
import type { HttpRequestConfig } from '@inertiajs/core'
import { afterEach, expect, test } from 'vitest'
import { httpApi } from '@/http/client'
import type { SearchSettings } from '@/types/api'
import { RemoteConfirmation } from './ConfirmRemoteDialog'
import { draftOf, needsConfirmation, requestOf, startingKinds } from './model'
import { BacklogCard } from './BacklogCard'

const OFF: SearchSettings = {
  embeddings: { enabled: false, remote: false, endpoint: '', model: '', confirmedBy: null, kinds: [], rerank: false },
  backlog: { pending: 12, claimed: 2, dead: 1 },
  vectorsAvailable: true,
  embedderAvailable: true,
}

const original = http.getClient()

afterEach(() => http.setClient(original))

function serve(reply: SearchSettings): HttpRequestConfig[] {
  const seen: HttpRequestConfig[] = []
  http.setClient({
    request: async (config) => {
      seen.push(config)
      return { status: 200, data: JSON.stringify(reply), headers: {} }
    },
  })
  return seen
}

test('the search page keeps remote endpoints behind an explicit confirmation', async () => {
  const remote = { ...draftOf(OFF.embeddings), enabled: true, remote: true, endpoint: ' https://api.example.org/v1 ', model: 'text-embedding-3-small' }
  expect(needsConfirmation(OFF.embeddings, remote)).toBe(true)
  expect(needsConfirmation(OFF.embeddings, { ...remote, remote: false })).toBe(false)
  const confirmed = { ...OFF.embeddings, enabled: true, remote: true, endpoint: 'https://api.example.org/v1', confirmedBy: 1 }
  expect(needsConfirmation(confirmed, draftOf(confirmed))).toBe(false)
  expect(needsConfirmation(confirmed, { ...draftOf(confirmed), endpoint: 'https://other.example.org' })).toBe(true)

  const plain = requestOf(remote, false, null)
  expect(plain).toMatchObject({ remote: true, endpoint: 'https://api.example.org/v1', confirmRemote: false, kinds: null })
  expect(requestOf({ ...remote, enabled: false }, false, null)).toMatchObject({ enabled: false, remote: false, endpoint: '', model: '' })

  const dialog = renderToStaticMarkup(<RemoteConfirmation endpoint="https://api.example.org/v1" initial={startingKinds(OFF.embeddings)} busy={false} onConfirm={() => undefined} onCancel={() => undefined} />)
  expect(dialog).toContain('Data leaves this server')
  expect(dialog).toContain('https://api.example.org/v1')
  expect(dialog).toContain('Also send mail and chat (sensitive)')
  expect(dialog).not.toMatch(/aria-label="Mail"/)
  expect(dialog).toMatch(/<button[^>]*disabled[^>]*>[^<]*Confirm and send/)

  const seen = serve({ ...OFF, embeddings: confirmed })
  await httpApi.updateSearchSettings(requestOf(remote, true, ['file']))
  expect(seen[0]).toMatchObject({ method: 'put', url: '/admin/search/settings', data: { confirmRemote: true, kinds: ['file'] } })

  const backlog = renderToStaticMarkup(<BacklogCard backlog={OFF.backlog} />)
  expect(backlog).toContain('Dead letters')
})
