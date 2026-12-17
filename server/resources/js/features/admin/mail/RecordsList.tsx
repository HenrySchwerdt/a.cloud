import type { MailDnsRecordView, MailRecordState } from '@/types/api'
import { useFormat, useT, type MessageKey } from '@/i18n'
import { CopyField } from '@/ui/CopyField'
import { StatusChip, Tag } from '@/ui/kit'
import type { Signal } from '@/ui/theme/signal'
import { groupRecords, recordKey } from './mailModel'

const STATE_SIGNALS: Record<MailRecordState, Signal> = { found: 'green', missing: 'red', unknown: 'gray' }
const STATE_LABELS: Record<MailRecordState, MessageKey> = { found: 'admin.mail.state.found', missing: 'admin.mail.state.missing', unknown: 'admin.mail.state.unknown' }
const PURPOSES: Record<string, MessageKey> = { mx: 'admin.mail.purpose.mx', spf: 'admin.mail.purpose.spf', dkim: 'admin.mail.purpose.dkim', 'dkim-retired': 'admin.mail.purpose.dkimRetired', dmarc: 'admin.mail.purpose.dmarc' }

type Props = { records: readonly MailDnsRecordView[]; states?: ReadonlyMap<string, MailRecordState> }

export function RecordsList({ records, states }: Props) {
  const t = useT()
  const format = useFormat()
  const copy = { copyLabel: t('common.copy'), copiedLabel: t('common.copied'), failedLabel: t('error.generic') }
  return (
    <div className="grid gap-4">
      {groupRecords(records).map((group) => {
        const title = PURPOSES[group.purpose]
        return (
          <section key={group.purpose} aria-label={title ? t(title) : group.purpose} className="grid gap-2">
            <h3 className="text-sm font-medium">{title ? t(title) : group.purpose}</h3>
            {group.records.map((record) => {
              const state = states?.get(recordKey(record))
              return (
                <div key={recordKey(record)} className="grid gap-2 rounded-md border border-border p-3">
                  <div className="flex items-center gap-2">
                    <Tag strong>{record.kind}</Tag>
                    {record.priority === null ? null : <Tag>{t('admin.mail.priority', { n: record.priority })}</Tag>}
                    <span className="flex-1" />
                    {state ? <StatusChip label={t(STATE_LABELS[state])} signal={STATE_SIGNALS[state]} /> : null}
                  </div>
                  {record.keepUntil === null ? null : <p className="text-sm text-muted-foreground">{t('admin.mail.retiredHint', { date: format.date(record.keepUntil) })}</p>}
                  <CopyField label={t('admin.mail.recordName')} value={record.name} {...copy} />
                  <CopyField label={t('admin.mail.recordValue')} value={record.value} {...copy} />
                </div>
              )
            })}
          </section>
        )
      })}
    </div>
  )
}
