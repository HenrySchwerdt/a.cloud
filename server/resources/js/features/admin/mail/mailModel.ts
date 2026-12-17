import type { MailDnsCheckView, MailDnsRecordView, MailRecordState } from '@/types/api'

const ORDER = ['mx', 'spf', 'dkim', 'dkim-retired', 'dmarc']

export type RecordGroup = { purpose: string; records: MailDnsRecordView[] }

export function groupRecords(records: readonly MailDnsRecordView[]): RecordGroup[] {
  const purposes = [...new Set(records.map((record) => record.purpose))].sort((a, b) => rank(a) - rank(b))
  return purposes.map((purpose) => ({ purpose, records: records.filter((record) => record.purpose === purpose) }))
}

function rank(purpose: string): number {
  const index = ORDER.indexOf(purpose)
  return index === -1 ? ORDER.length : index
}

export function recordKey(record: MailDnsRecordView): string {
  return `${record.purpose}|${record.kind}|${record.name}|${record.value}`
}

export function stateMap(checks: readonly MailDnsCheckView[]): Map<string, MailRecordState> {
  return new Map(checks.map((check) => [recordKey(check.record), check.state]))
}

export function hasKey(selector: string | null): selector is string {
  return selector !== null && selector !== ''
}
