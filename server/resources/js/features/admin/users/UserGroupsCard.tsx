import { router } from '@inertiajs/react'
import type { GroupView } from '@/types/api'
import { useT } from '@/i18n'
import { Card } from '@/ui/Card'
import { SelectField } from '@/ui/Fields'
import { TagChip } from '@/ui/kit'

type Props = { userId: number; member: GroupView[]; all: GroupView[] }

function save(userId: number, ids: number[]): void {
  router.put(`/admin/users/${userId}/groups`, { groupIds: ids }, { preserveScroll: true, preserveState: true, only: ['detail', 'groups'] })
}

export function UserGroupsCard({ userId, member, all }: Props) {
  const t = useT()
  const ids = member.map((group) => group.id)
  const rest = all.filter((group) => !ids.includes(group.id))
  return (
    <Card title={t('admin.user.groups')} description={t('admin.user.groupsLead')}>
      {member.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('admin.user.noGroups')}</p>
      ) : (
        <ul className="flex flex-wrap gap-1.5" aria-label={t('admin.user.groups')}>
          {member.map((group) => (
            <li key={group.id}>
              <TagChip label={group.name} onDelete={() => save(userId, ids.filter((id) => id !== group.id))} />
            </li>
          ))}
        </ul>
      )}
      {rest.length > 0 ? (
        <SelectField label={t('admin.user.addGroup')} value="" onChange={(event) => (event.target.value === '' ? undefined : save(userId, [...ids, Number(event.target.value)]))}>
          <option value="">—</option>
          {rest.map((group) => (
            <option key={group.id} value={group.id}>
              {group.name}
            </option>
          ))}
        </SelectField>
      ) : null}
    </Card>
  )
}
