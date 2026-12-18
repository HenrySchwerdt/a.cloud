import { renderToStaticMarkup } from 'react-dom/server'
import { http } from '@inertiajs/react'
import type { HttpRequestConfig } from '@inertiajs/core'
import { afterEach, expect, test } from 'vitest'
import type { MailRelayTestView, MailRelayView } from '@/types/api'
import { RelayCard } from './RelayCard'
import { relayApi } from './relayApi'

const STORED: MailRelayView = { host: 'email-smtp.eu-central-1.amazonaws.com', port: 587, username: 'AKIAEXAMPLE', hasPassword: true }
const PASSED: MailRelayTestView = { ok: true, message: '', queued: true }

const original = http.getClient()

afterEach(() => http.setClient(original))

function serve(replies: Record<string, unknown>): HttpRequestConfig[] {
  const seen: HttpRequestConfig[] = []
  http.setClient({
    request: async (config) => {
      seen.push(config)
      const reply = replies[`${config.method} ${config.url}`]
      return { status: reply === undefined ? 204 : 200, data: reply === undefined ? '' : JSON.stringify(reply), headers: {} }
    },
  })
  return seen
}

test('without a relay the card says that mail goes out directly and offers no test', () => {
  const markup = renderToStaticMarkup(<RelayCard relay={null} />)
  expect(markup).toContain('Off: mail goes straight to the servers of the recipients.')
  expect(markup).toContain('Save relay')
  expect(markup).not.toContain('Send a test message to')
  expect(markup).not.toContain('Remove relay')
})

test('a stored relay shows its server, keeps the password hidden and offers test and removal', () => {
  const markup = renderToStaticMarkup(<RelayCard relay={STORED} />)
  expect(markup).toContain('On: all mail goes through email-smtp.eu-central-1.amazonaws.com.')
  expect(markup).toContain('value="email-smtp.eu-central-1.amazonaws.com"')
  expect(markup).toContain('Stored. Leave empty to keep it.')
  expect(markup).toContain('Send a test message to')
  expect(markup).toContain('Remove relay')
})

test('saving without a new password keeps the stored one, and the test sends the address or nothing', async () => {
  const seen = serve({ 'put /admin/mail/relay': STORED, 'post /admin/mail/relay/test': PASSED })
  await relayApi.save({ host: STORED.host, port: 465, username: STORED.username, password: null })
  expect(seen[0]).toMatchObject({ method: 'put', url: '/admin/mail/relay', data: { host: STORED.host, port: 465, username: 'AKIAEXAMPLE', password: null } })
  expect(await relayApi.test(' henry@example.org ')).toEqual(PASSED)
  expect(seen[1]).toMatchObject({ method: 'post', url: '/admin/mail/relay/test', data: { to: 'henry@example.org' } })
  await relayApi.test('')
  expect(seen[2]).toMatchObject({ data: { to: null } })
  await relayApi.remove()
  expect(seen[3]).toMatchObject({ method: 'delete', url: '/admin/mail/relay' })
})
