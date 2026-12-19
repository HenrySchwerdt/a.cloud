import { expect, test } from 'vitest'
import { renderWithTheme } from '@/ui/iconAudit'
import { ZoneGate } from './ZoneGate'

test('renders children when resource access is available', () => {
  const html = renderWithTheme(
    <ZoneGate target="files" access={{ state: 'available' }} title="Contract.pdf" compact>
      <span>Open Contract.pdf</span>
    </ZoneGate>,
  )
  expect(html).toContain('Open Contract.pdf')
  expect(html).not.toContain('data-zone-restricted')
})

test('renders compact lock card when resource access is zone restricted', () => {
  const html = renderWithTheme(
    <ZoneGate
      target="files"
      access={{ state: 'zoneRestricted', requiredZone: 'vpn', zoneLabel: 'Corporate VPN' }}
      title="Contract.pdf"
      compact
    >
      <span>Open Contract.pdf</span>
    </ZoneGate>,
  )
  expect(html).not.toContain('Open Contract.pdf')
  expect(html).toContain('Contract.pdf')
  expect(html).toContain('Corporate VPN')
  expect(html).toContain('data-zone-restricted="vpn"')
})

test('masks item title when metadata masking is active', () => {
  const html = renderWithTheme(
    <ZoneGate
      target="files"
      access={{ state: 'zoneRestricted', requiredZone: 'vpn', zoneLabel: 'Corporate VPN' }}
      title="Secret.pdf"
      masked
      compact
    >
      <span>Open Secret.pdf</span>
    </ZoneGate>,
  )
  expect(html).not.toContain('Secret.pdf')
  expect(html).toContain('Protected item')
})
