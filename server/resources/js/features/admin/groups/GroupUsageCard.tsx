import type { GroupUsageView } from '@/types/api'
import { useT } from '@/i18n'
import { Button } from '@/ui/Button'
import { Card } from '@/ui/Card'
import { ListRow, RowList } from '@/ui/ListRow'
import { StatusChip } from '@/ui/kit'
import { FolderSymlinkIcon, KeyRoundIcon, ScaleIcon } from 'lucide-react'

export function GroupUsageCard({ usage }: { usage: GroupUsageView }) {
  const t = useT()
  const empty = usage.teamFolders.length === 0 && usage.rules.length === 0
  return (
    <Card
      title={t('admin.group.usage')}
      description={t('admin.group.usageLead')}
      actions={
        <Button variant="quiet" compact icon={ScaleIcon} href="/admin/permissions">
          {t('admin.group.usage.explain')}
        </Button>
      }
    >
      {empty ? <p className="text-sm text-muted-foreground">{t('admin.group.usage.none')}</p> : null}
      {usage.teamFolders.length > 0 ? (
        <RowList label={t('admin.group.usage.folders')}>
          {usage.teamFolders.map((name) => (
            <ListRow key={name} icon={FolderSymlinkIcon} title={name} description={t('admin.group.usage.folders')} />
          ))}
        </RowList>
      ) : null}
      {usage.rules.length > 0 ? (
        <RowList label={t('admin.group.usage.rules')}>
          {usage.rules.map((rule) => (
            <ListRow
              key={rule.id}
              icon={KeyRoundIcon}
              title={rule.name}
              description={t('admin.group.usage.rules')}
              trailing={<StatusChip label={rule.effect === 'deny' ? t('admin.permissions.deny') : t('admin.permissions.allow')} signal={rule.effect === 'deny' ? 'red' : 'green'} />}
            />
          ))}
        </RowList>
      ) : null}
    </Card>
  )
}
