import { useState } from 'react'
import { router } from '@inertiajs/react'
import type { GroupUsageView, GroupView as Group, Person } from '@/types/api'
import { useT } from '@/i18n'
import { Avatar } from '@/ui/Avatar'
import { Button, IconButton } from '@/ui/Button'
import { Card } from '@/ui/Card'
import { TextField } from '@/ui/Fields'
import { Icon } from '@/ui/Icon'
import { List } from '@/ui/List'
import { Page } from '@/ui/Page'
import { RowButton } from '@/ui/kit'
import { GroupUsageCard } from './groups/GroupUsageCard'
import { ArrowLeftIcon, SearchIcon, XIcon } from 'lucide-react'

const SHOWN = 8

function save(group: Group, ids: number[]): void {
  router.put(`/admin/groups/${group.id}/members`, { userIds: ids }, { preserveScroll: true, preserveState: true, only: ['group', 'members', 'candidates', 'usage'] })
}

function matches(person: Person, q: string): boolean {
  return `${person.displayName} ${person.username}`.toLowerCase().includes(q.toLowerCase())
}

type Props = { group: Group; members: Person[]; candidates?: Person[]; usage?: GroupUsageView }

export function GroupDetail({ group, members, candidates = [], usage = { teamFolders: [], rules: [] } }: Props) {
  const t = useT()
  const [q, setQ] = useState('')
  const found = candidates.filter((person) => matches(person, q.trim())).slice(0, SHOWN)
  return (
    <Page
      title={group.name}
      lead={t('admin.groups.detailLead')}
      actions={
        <Button variant="outlined" icon={ArrowLeftIcon} href="/admin/groups">
          {t('admin.groups.back')}
        </Button>
      }
    >
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Card title={t('admin.groups.members')} description={t.plural('share.members', members.length)} label={t('admin.groups.members')}>
          <TextField label={t('admin.group.search')} value={q} autoComplete="off" onChange={(event) => setQ(event.target.value)} trailing={<Icon icon={SearchIcon} size={16} />} />
          {q.trim() !== '' ? (
            found.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t('admin.group.noCandidates')}</p>
            ) : (
              <List label={t('admin.groups.addMember')} className="divide-y-0 p-1">
                {found.map((person) => (
                  <li key={person.id}>
                    <RowButton className="min-h-row gap-3 px-2" onClick={() => save(group, [...members.map((member) => member.id), person.id])}>
                      <Avatar name={person.displayName} id={person.id} size={24} />
                      <span className="text-base">{person.displayName}</span>
                      <span className="text-sm text-muted-foreground">{person.username}</span>
                    </RowButton>
                  </li>
                ))}
              </List>
            )
          ) : null}
          {members.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t('admin.groups.noMembers')}</p>
          ) : (
            <ul>
              {members.map((member) => (
                <li key={member.id} className="group flex min-h-row items-center gap-3 border-t border-border">
                  <Avatar name={member.displayName} id={member.id} size={28} />
                  <a href={`/admin/users/${member.id}`} className="min-w-0 flex-1 text-foreground no-underline">
                    <span className="block truncate text-base">{member.displayName}</span>
                    <span className="block truncate text-sm text-muted-foreground">{member.username}</span>
                  </a>
                  <IconButton icon={XIcon} label={t('admin.groups.removeMember', { name: member.displayName })} onClick={() => save(group, members.filter((other) => other.id !== member.id).map((other) => other.id))} />
                </li>
              ))}
            </ul>
          )}
        </Card>
        <GroupUsageCard usage={usage} />
      </div>
    </Page>
  )
}
