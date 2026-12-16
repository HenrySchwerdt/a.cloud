import { router } from '@inertiajs/react'
import type { NoticeView } from '@/types/api'
import { useFormat, useT } from '@/i18n'
import { deviceLabel } from '@/i18n/device'
import { Button } from '@/ui/Button'
import { Card } from '@/ui/Card'
import { ListRow, RowList } from '@/ui/ListRow'
import { CircleAlertIcon, InfoIcon } from 'lucide-react'

export function NoticesCard({ notices }: { notices: NoticeView[] }) {
  const t = useT()
  const format = useFormat()
  if (notices.length === 0) return null
  const unread = notices.some((notice) => !notice.isRead)
  return (
    <Card
      title={t('notices.title')}
      description={t('notices.body')}
      actions={
        unread ? (
          <Button variant="outlined" compact onClick={() => router.post('/account/notices/read', {}, { preserveScroll: true })}>
            {t('notices.read')}
          </Button>
        ) : null
      }
    >
      <RowList label={t('notices.title')}>
        {notices.map((notice) => (
          <ListRow
            key={notice.id}
            icon={notice.isRead ? InfoIcon : CircleAlertIcon}
            title={notice.kind === 'new_device' ? t('notices.newDevice', { device: deviceLabel(t, notice.details.userAgent ?? '') ?? t('sessions.unknownDevice'), ip: notice.details.address ?? '' }) : notice.message}
            description={format.dateTime(notice.createdAt)}
          />
        ))}
      </RowList>
    </Card>
  )
}
