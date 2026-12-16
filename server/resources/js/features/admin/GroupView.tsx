import { Suspense, useState } from 'react'
import { router } from '@inertiajs/react'
import type { GroupView as Group, Person } from '@/types/api'
import { useResource } from '@/http/resource'
import { loaders, targetsCache } from '@/http/resources'
import { useT } from '@/i18n'
import { Avatar } from '@/ui/Avatar'
import { Button, IconButton } from '@/ui/Button'
import { Card } from '@/ui/Card'
import { TextField } from '@/ui/Fields'
import { Icon } from '@/ui/Icon'
import { Page } from '@/ui/Page'
import { RowButton } from '@/ui/kit'
import { useDebounced } from '@/ui/hooks/useDebounced'
import { ArrowLeftIcon, UserPlusIcon, XIcon } from 'lucide-react'

function save(group: Group, ids: number[]): void {
  router.put(`/admin/groups/${group.id}/members`, { userIds: ids }, { preserveScroll: true, preserveState: true, only: ['group', 'members'] })
}

function Candidates({ q, members, group }: { q: string; members: readonly Person[]; group: Group }) {
  const t = useT()
  const found = useResource(targetsCache, q, loaders.targets(q)).people.filter((person) => !members.some((member) => member.id === person.id))
  if (found.length === 0) return <p className="text-sm text-muted-foreground">{t('share.noMatches')}</p>
  return (
    <ul aria-label={t('admin.groups.addMember')} className="rounded-md border border-border p-1">
      {found.map((person) => (
        <li key={person.id}>
          <RowButton className="min-h-row gap-3 px-2" onClick={() => save(group, [...members.map((member) => member.id), person.id])}>
            <Avatar name={person.displayName} id={person.id} size={24} />
            <span className="text-base">{person.displayName}</span>
            <span className="text-sm text-muted-foreground">{person.username}</span>
          </RowButton>
        </li>
      ))}
    </ul>
  )
}

export function GroupDetail({ group, members }: { group: Group; members: Person[] }) {
  const t = useT()
  const [q, setQ] = useState('')
  const debounced = useDebounced(q.trim(), 200)
  return (
    <Page
      title={group.name}
      lead={t('admin.groups.detailLead')}
      width="narrow"
      actions={
        <Button variant="outlined" icon={ArrowLeftIcon} href="/admin/groups">
          {t('admin.groups.back')}
        </Button>
      }
    >
      <Card title={t('admin.groups.members')} description={t.plural('share.members', members.length)} label={t('admin.groups.members')}>
        <TextField label={t('admin.groups.addMember')} value={q} autoComplete="off" onChange={(event) => setQ(event.target.value)} trailing={<Icon icon={UserPlusIcon} size={16} />} />
        {debounced ? (
          <Suspense fallback={<p className="text-sm text-muted-foreground">{t('common.loading')}</p>}>
            <Candidates q={debounced} members={members} group={group} />
          </Suspense>
        ) : null}
        {members.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('admin.groups.noMembers')}</p>
        ) : (
          <ul>
            {members.map((member) => (
              <li key={member.id} className="flex min-h-row items-center gap-3 border-t border-border">
                <Avatar name={member.displayName} id={member.id} size={28} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-base">{member.displayName}</span>
                  <span className="block truncate text-sm text-muted-foreground">{member.username}</span>
                </span>
                <IconButton icon={XIcon} label={t('admin.groups.removeMember', { name: member.displayName })} onClick={() => save(group, members.filter((other) => other.id !== member.id).map((other) => other.id))} />
              </li>
            ))}
          </ul>
        )}
      </Card>
    </Page>
  )
}
