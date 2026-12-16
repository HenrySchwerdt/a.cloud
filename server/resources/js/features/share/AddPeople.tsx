import { Suspense, useState } from 'react'
import Box from '@mui/material/Box'
import List from '@mui/material/List'
import ListItem from '@mui/material/ListItem'
import ListItemAvatar from '@mui/material/ListItemAvatar'
import { ListAction } from '@/ui/kit'
import ListItemText from '@mui/material/ListItemText'
import Typography from '@mui/material/Typography'
import type { FileEntry, Role } from '@/types/api'
import { httpApi } from '@/http/client'
import { usePeek, useResource } from '@/http/resource'
import { loaders, sharesCache, targetsCache } from '@/http/resources'
import { useT } from '@/i18n'
import { Avatar } from '@/ui/Avatar'
import { TextField } from '@/ui/Fields'
import { Select } from '@/ui/kit'
import { Icon } from '@/ui/Icon'
import { notifyError } from '@/ui/hooks/snackbar'
import { useDebounced } from '@/ui/hooks/useDebounced'
import { addShare } from './shareCache'
import { failureText } from '@/i18n/serverErrors'
import { UserPlusIcon, UsersRoundIcon } from 'lucide-react'

type Props = { entry: FileEntry }

function Suggestions({ entry, q, role, onDone }: { entry: FileEntry; q: string; role: Role; onDone: () => void }) {
  const t = useT()
  const targets = useResource(targetsCache, q, loaders.targets(q))
  const existing = usePeek(sharesCache, String(entry.id)) ?? []
  const sharedUsers = new Set(existing.flatMap((share) => (share.grantee.kind === 'user' ? [share.grantee.person.id] : [])))
  const sharedGroups = new Set(existing.flatMap((share) => (share.grantee.kind === 'group' ? [share.grantee.id] : [])))
  const people = targets.people.filter((person) => person.id !== entry.owner.id && !sharedUsers.has(person.id))
  const groups = targets.groups.filter((group) => !sharedGroups.has(group.id))
  const create = (grantee: { kind: 'user'; id: number } | { kind: 'group'; id: number }) => {
    httpApi.createShare(entry.id, { grantee, role, expiresAt: null, password: null }).then(
      (share) => {
        addShare(entry.id, share)
        onDone()
      },
      (failure) => notifyError(failureText(t, failure)),
    )
  }
  if (people.length + groups.length === 0) {
    return (
      <Typography variant="body1" color="text.secondary" sx={{ py: 1.5, px: 1 }}>
        {t('share.noMatches')}
      </Typography>
    )
  }
  return (
    <List role="listbox" aria-label={t('share.suggestions')} dense sx={{ maxHeight: 220, overflow: 'auto' }}>
      {people.map((person) => (
        <ListItem key={`u${person.id}`} role="option" aria-selected={false} disablePadding>
          <ListAction onClick={() => create({ kind: 'user', id: person.id })} variant="rounded">
            <ListItemAvatar>
              <Avatar name={person.displayName} id={person.id} size={32} />
            </ListItemAvatar>
            <ListItemText primary={person.displayName} secondary={person.username} />
          </ListAction>
        </ListItem>
      ))}
      {groups.map((group) => (
        <ListItem key={`g${group.id}`} role="option" aria-selected={false} disablePadding>
          <ListAction onClick={() => create({ kind: 'group', id: group.id })} variant="rounded">
            <ListItemAvatar>
              <Box sx={{ width: 32, height: 32, borderRadius: '50%', display: 'grid', placeItems: 'center', backgroundColor: 'surfaceContainerHigh' }}>
                <Icon icon={UsersRoundIcon} size={20} />
              </Box>
            </ListItemAvatar>
            <ListItemText primary={group.name} secondary={t.plural('share.members', group.memberCount)} />
          </ListAction>
        </ListItem>
      ))}
    </List>
  )
}

export function AddPeople({ entry }: Props) {
  const t = useT()
  const [q, setQ] = useState('')
  const [role, setRole] = useState<Role>('viewer')
  const debounced = useDebounced(q.trim(), 160)
  return (
    <Box sx={{ mt: 1 }}>
      <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
        <TextField
          label={t('share.addPeople')}
          value={q}
          autoComplete="off"
          role="combobox"
          aria-expanded={debounced.length > 0}
          onChange={(event) => setQ(event.target.value)}
          trailing={<Icon icon={UserPlusIcon} size={20} />}
        />
        {q.trim().length > 0 ? <Box sx={{ pt: 1.5 }}>
          <Select
            label={t('share.role')}
            value={role}
            onChange={(next) => setRole(next === 'editor' ? 'editor' : 'viewer')}
            options={[
              { value: 'viewer', label: t('share.role.viewer'), text: t('share.role.viewer'), description: t('share.role.viewerHint') },
              { value: 'editor', label: t('share.role.editor'), text: t('share.role.editor'), description: t('share.role.editorHint') },
            ]}
          />
        </Box> : null}
      </Box>
      {debounced.length > 0 ? (
        <Suspense
          fallback={
            <Typography variant="body1" color="text.secondary" sx={{ py: 1.5, px: 1 }}>
              {t('common.loading')}
            </Typography>
          }
        >
          <Suggestions entry={entry} q={debounced} role={role} onDone={() => setQ('')} />
        </Suspense>
      ) : null}
    </Box>
  )
}
