import { Suspense, useState } from 'react'
import { router } from '@inertiajs/react'
import Box from '@mui/material/Box'
import List from '@mui/material/List'
import ListItem from '@mui/material/ListItem'
import ListItemAvatar from '@mui/material/ListItemAvatar'
import { ListAction } from '@/ui/kit'
import ListItemText from '@mui/material/ListItemText'
import Paper from '@mui/material/Paper'
import Typography from '@mui/material/Typography'
import type { GroupView as Group, Person } from '@/types/api'
import { useResource } from '@/http/resource'
import { loaders, targetsCache } from '@/http/resources'
import { useT } from '@/i18n'
import { Avatar } from '@/ui/Avatar'
import { Button, IconButton } from '@/ui/Button'
import { TextField } from '@/ui/Fields'
import { Icon } from '@/ui/Icon'
import { useDebounced } from '@/ui/hooks/useDebounced'
import { AdminPage } from './AdminPage'
import { ArrowLeftIcon, UserPlusIcon, XIcon } from 'lucide-react'

function save(group: Group, ids: number[]): void {
  router.put(`/admin/groups/${group.id}/members`, { userIds: ids }, { preserveScroll: true, preserveState: true, only: ['group', 'members'] })
}

function Candidates({ q, members, group }: { q: string; members: readonly Person[]; group: Group }) {
  const t = useT()
  const found = useResource(targetsCache, q, loaders.targets(q)).people.filter((person) => !members.some((member) => member.id === person.id))
  if (found.length === 0) return <Typography color="text.secondary">{t('share.noMatches')}</Typography>
  return (
    <List dense sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 2, mb: 2 }}>
      {found.map((person) => (
        <ListItem key={person.id} disablePadding>
          <ListAction onClick={() => save(group, [...members.map((member) => member.id), person.id])}>
            <ListItemAvatar>
              <Avatar name={person.displayName} id={person.id} size={32} />
            </ListItemAvatar>
            <ListItemText primary={person.displayName} secondary={person.username} />
          </ListAction>
        </ListItem>
      ))}
    </List>
  )
}

export function GroupDetail({ group, members }: { group: Group; members: Person[] }) {
  const t = useT()
  const [q, setQ] = useState('')
  const debounced = useDebounced(q.trim(), 200)
  return (
    <AdminPage
      title={group.name}
      lead={t.plural('share.members', members.length)}
      actions={
        <Button variant="outlined" icon={ArrowLeftIcon} href="/admin/groups">
          {t('admin.groups.back')}
        </Button>
      }
    >
      <Paper component="section" aria-label={t('admin.groups.members')} variant="outlined" sx={{ p: 3, borderRadius: 2, maxWidth: 720, borderColor: 'divider' }}>
        <TextField label={t('admin.groups.addMember')} value={q} autoComplete="off" onChange={(event) => setQ(event.target.value)} trailing={<Icon icon={UserPlusIcon} size={20} />} />
        <Box sx={{ mt: 2 }}>
          {debounced ? (
            <Suspense fallback={<Typography color="text.secondary">{t('common.loading')}</Typography>}>
              <Candidates q={debounced} members={members} group={group} />
            </Suspense>
          ) : null}
          {members.length === 0 ? (
            <Typography color="text.secondary">{t('admin.groups.noMembers')}</Typography>
          ) : (
            <List disablePadding>
              {members.map((member) => (
                <ListItem
                  key={member.id}
                  disableGutters
                  secondaryAction={<IconButton icon={XIcon} label={t('admin.groups.removeMember', { name: member.displayName })} onClick={() => save(group, members.filter((other) => other.id !== member.id).map((other) => other.id))} />}
                >
                  <ListItemAvatar>
                    <Avatar name={member.displayName} id={member.id} size={36} />
                  </ListItemAvatar>
                  <ListItemText primary={member.displayName} secondary={member.username} />
                </ListItem>
              ))}
            </List>
          )}
        </Box>
      </Paper>
    </AdminPage>
  )
}
