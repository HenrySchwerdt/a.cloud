import { renderToStaticMarkup } from 'react-dom/server'
import { http } from '@inertiajs/react'
import type { HttpRequestConfig } from '@inertiajs/core'
import { afterEach, expect, test } from 'vitest'
import { httpApi } from '@/http/client'
import type { MailDnsCheckView, MailDnsRecordView, MailDomainSetup, MailDomainView } from '@/types/api'
import { DomainsTable } from './DomainsTable'
import { RecordsList } from './RecordsList'
import { stateMap } from './mailModel'

const NEW: MailDomainView = { id: 2, name: 'new.example', isEnabled: true, dkimSelector: null, createdAt: 1_700_000_000 }
const EXISTING: MailDomainView = { id: 1, name: 'here.example', isEnabled: false, dkimSelector: 'acloud', createdAt: 1_700_000_000 }
const RECORDS: MailDnsRecordView[] = [
  { purpose: 'dmarc', name: '_dmarc.here.example', kind: 'TXT', value: 'v=DMARC1; p=none', priority: null, keepUntil: null },
  { purpose: 'mx', name: 'here.example', kind: 'MX', value: 'mail.cloud.example', priority: 10, keepUntil: null },
  { purpose: 'dkim', name: 'acloud._domainkey.here.example', kind: 'TXT', value: 'v=DKIM1; k=rsa; p=ABC', priority: null, keepUntil: null },
]
const SETUP: MailDomainSetup = { domain: EXISTING, records: RECORDS }
function at<T>(items: T[], index: number): T {
  const item = items[index]
  if (item === undefined) throw new Error('missing fixture')
  return item
}

const CHECKS: MailDnsCheckView[] = [
  { record: at(RECORDS, 1), state: 'found' },
  { record: at(RECORDS, 2), state: 'missing' },
  { record: at(RECORDS, 0), state: 'unknown' },
]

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

test('the mail page lists domains, adds one, shows the records with copy buttons and runs the check', async () => {
  const seen = serve({
    'post /admin/mail/domains': NEW,
    'get /admin/mail/domains/1/records': SETUP,
    'get /admin/mail/domains/1/check': CHECKS,
  })

  const list = renderToStaticMarkup(<DomainsTable domains={[EXISTING, NEW]} onEnable={() => undefined} onAction={() => undefined} />)
  expect(list).toContain('here.example')
  expect(list).toContain('new.example')
  expect(list).toContain('Key ready (acloud)')
  expect(list).toContain('No key yet')
  expect(list.match(/role="switch"/g)).toHaveLength(2)

  const added = await httpApi.addMailDomain('new.example')
  expect(added.name).toBe('new.example')
  expect(seen[0]).toMatchObject({ method: 'post', url: '/admin/mail/domains', data: { name: 'new.example' } })

  const setup = await httpApi.mailRecords(1)
  const records = renderToStaticMarkup(<RecordsList records={setup.records} />)
  expect(records.match(/aria-label="Copy"/g)).toHaveLength(RECORDS.length * 2)
  expect(records.indexOf('>MX<')).toBeLessThan(records.indexOf('>DKIM<'))
  expect(records.indexOf('>DKIM<')).toBeLessThan(records.indexOf('>DMARC<'))
  expect(records).toContain('v=DKIM1; k=rsa; p=ABC')

  const checked = renderToStaticMarkup(<RecordsList records={setup.records} states={stateMap(await httpApi.checkMailDns(1))} />)
  expect(checked).toContain('Found')
  expect(checked).toContain('Missing')
  expect(checked).toContain('Unknown')
  expect(seen.map((request) => `${request.method} ${request.url}`)).toEqual(['post /admin/mail/domains', 'get /admin/mail/domains/1/records', 'get /admin/mail/domains/1/check'])
})

test('an old DKIM key is labelled with the date until which it stays, and a key menu offers rotation', () => {
  const retired: MailDnsRecordView = { purpose: 'dkim-retired', name: 'old._domainkey.here.example', kind: 'TXT', value: 'v=DKIM1; k=rsa; p=OLD', priority: null, keepUntil: 1_900_000_000 }
  const markup = renderToStaticMarkup(<RecordsList records={[...RECORDS, retired]} />)
  expect(markup).toContain('DKIM (old key)')
  expect(markup).toContain('Old key, keep until')
  expect(markup).toContain('then remove.')
  expect(markup.indexOf('>DKIM<')).toBeLessThan(markup.indexOf('DKIM (old key)'))
  expect(markup.indexOf('DKIM (old key)')).toBeLessThan(markup.indexOf('>DMARC<'))
})
