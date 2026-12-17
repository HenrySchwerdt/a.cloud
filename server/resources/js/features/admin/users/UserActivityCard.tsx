import type { AuditEventView } from '@/types/api'
import { useFormat, useT } from '@/i18n'
import { sentenceOf } from '@/features/audit/light'
import { Button } from '@/ui/Button'
import { Card } from '@/ui/Card'
import { ListRow, RowList } from '@/ui/ListRow'
import { ReceiptTextIcon } from 'lucide-react'

export function UserActivityCard({ username, events }: { username: string; events: AuditEventView[] }) {
  const t = useT()
  const format = useFormat()
  return (
    <Card
      title={t('admin.user.activity')}
      description={t('admin.user.activityLead')}
      actions={
        <Button variant="quiet" compact icon={ReceiptTextIcon} href={`/admin/audit?object=${encodeURIComponent(username)}`}>
          {t('admin.user.allActivity')}
        </Button>
      }
    >
      {events.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('admin.user.noActivity')}</p>
      ) : (
        <RowList label={t('admin.user.activity')}>
          {events.map((event) => (
            <ListRow key={event.id} title={sentenceOf(t, event)} description={`${format.dateTime(event.at)} · ${event.ip}`} />
          ))}
        </RowList>
      )}
    </Card>
  )
}
