import type { SearchBacklog } from '@/types/api'
import { useFormat, useT } from '@/i18n'
import { Card } from '@/ui/Card'
import { StatTile } from '@/ui/StatTile'
import { AlertTriangleIcon, ClockIcon, CogIcon } from 'lucide-react'

export function BacklogCard({ backlog }: { backlog: SearchBacklog }) {
  const t = useT()
  const format = useFormat()
  return (
    <Card title={t('admin.search.backlog.title')} description={t('admin.search.backlog.body')}>
      <div className="grid gap-3 sm:grid-cols-3">
        <StatTile icon={ClockIcon} label={t('admin.search.backlog.pending')} value={format.number(backlog.pending)} hint={t('admin.search.backlog.pendingHint')} />
        <StatTile icon={CogIcon} label={t('admin.search.backlog.claimed')} value={format.number(backlog.claimed)} hint={t('admin.search.backlog.claimedHint')} />
        <StatTile icon={AlertTriangleIcon} label={t('admin.search.backlog.dead')} value={format.number(backlog.dead)} hint={t('admin.search.backlog.deadHint')} />
      </div>
    </Card>
  )
}
