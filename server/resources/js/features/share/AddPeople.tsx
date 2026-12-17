import { useState } from 'react'
import type { FileEntry, Role } from '@/types/api'
import { httpApi } from '@/http/client'
import { useT } from '@/i18n'
import { failureText } from '@/i18n/serverErrors'
import { Avatar } from '@/ui/Avatar'
import { TextField } from '@/ui/Fields'
import { Select, RowButton } from '@/ui/kit'
import { Icon } from '@/ui/Icon'
import { notifyError } from '@/ui/hooks/snackbar'
import { useDebounced } from '@/ui/hooks/useDebounced'
import { GroupBadge } from './GroupBadge'
import { roleOptions } from './roles'
import { useShareTargets } from './useShareTargets'
import type { ShareList } from './useShareList'
import { UserPlusIcon } from 'lucide-react'

type Props = { entry: FileEntry; list: ShareList }

function Suggestions({ entry, list, q, role, onDone }: { entry: FileEntry; list: ShareList; q: string; role: Role; onDone: () => void }) {
  const t = useT()
  const targets = useShareTargets(q)
  const sharedUsers = new Set(list.shares.flatMap((share) => (share.grantee.kind === 'user' ? [share.grantee.person.id] : [])))
  const sharedGroups = new Set(list.shares.flatMap((share) => (share.grantee.kind === 'group' ? [share.grantee.id] : [])))
  const people = targets.people.filter((person) => person.id !== entry.owner.id && !sharedUsers.has(person.id))
  const groups = targets.groups.filter((group) => !sharedGroups.has(group.id))
  const create = (grantee: { kind: 'user'; id: number } | { kind: 'group'; id: number }) => {
    httpApi.createShare(entry.id, { grantee, role, expiresAt: null, password: null }).then(
      (share) => {
        list.add(share)
        onDone()
      },
      (failure) => notifyError(failureText(t, failure)),
    )
  }
  if (people.length + groups.length === 0) return <p className="px-2 py-3 text-sm text-muted-foreground">{t('share.noMatches')}</p>
  return (
    <ul role="listbox" aria-label={t('share.suggestions')} className="p-0 scroll-thin max-h-56 overflow-y-auto">
      {people.map((person) => (
        <li key={`u${person.id}`} role="option" aria-selected={false}>
          <RowButton className="h-12 gap-3 px-2" onClick={() => create({ kind: 'user', id: person.id })}>
            <Avatar name={person.displayName} id={person.id} size={32} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm">{person.displayName}</span>
              <span className="block truncate text-xs text-muted-foreground">{person.username}</span>
            </span>
          </RowButton>
        </li>
      ))}
      {groups.map((group) => (
        <li key={`g${group.id}`} role="option" aria-selected={false}>
          <RowButton className="h-12 gap-3 px-2" onClick={() => create({ kind: 'group', id: group.id })}>
            <GroupBadge />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm">{group.name}</span>
              <span className="block truncate text-xs text-muted-foreground">{t.plural('share.members', group.memberCount)}</span>
            </span>
          </RowButton>
        </li>
      ))}
    </ul>
  )
}

export function AddPeople({ entry, list }: Props) {
  const t = useT()
  const [q, setQ] = useState('')
  const [role, setRole] = useState<Role>('viewer')
  const debounced = useDebounced(q.trim(), 160)
  return (
    <div>
      <div className="flex items-end gap-2">
        <TextField
          label={t('share.addPeople')}
          value={q}
          autoComplete="off"
          role="combobox"
          aria-expanded={debounced.length > 0}
          onChange={(event) => setQ(event.target.value)}
          trailing={<Icon icon={UserPlusIcon} size={20} />}
        />
        {q.trim().length > 0 ? (
          <Select label={t('share.role')} value={role} onChange={(next) => setRole(next === 'editor' ? 'editor' : 'viewer')} options={roleOptions(t)} field />
        ) : null}
      </div>
      {debounced.length > 0 ? <Suggestions entry={entry} list={list} q={debounced} role={role} onDone={() => setQ('')} /> : null}
    </div>
  )
}
