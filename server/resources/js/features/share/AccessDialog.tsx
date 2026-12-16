import { Suspense, useReducer } from 'react'
import Box from '@mui/material/Box'
import List from '@mui/material/List'
import ListItem from '@mui/material/ListItem'
import ListItemAvatar from '@mui/material/ListItemAvatar'
import ListItemText from '@mui/material/ListItemText'
import Typography from '@mui/material/Typography'
import { useResource } from '@/http/resource'
import { loaders, targetsCache } from '@/http/resources'
import { Avatar } from '@/ui/Avatar'
import { Button } from '@/ui/Button'
import { Dialog } from '@/ui/Dialog'
import { TextField } from '@/ui/Fields'
import { ListAction, Select } from '@/ui/kit'
import { useLoadOnChange } from '@/ui/hooks/useLoadOnChange'
import { notifyError } from '@/ui/hooks/snackbar'

export type Grantee = { kind: 'user' | 'group'; id: number }
export type AccessEntry<R extends string> = { id: number; role: R; grantee: Grantee; name: string; subtitle?: string }
export type AccessRole<R extends string> = { value: R; label: string; description?: string }

export type AccessLabels = { add: string; role: string; done: string; remove: string; noMatches: string; loading: string; failed: string }

export type AccessDialogProps<R extends string> = {
  title: string
  roles: readonly AccessRole<R>[]
  defaultRole: R
  labels: AccessLabels
  load: () => Promise<AccessEntry<R>[]>
  add: (grantee: Grantee, role: R) => Promise<AccessEntry<R>>
  update: (entry: AccessEntry<R>, role: R) => Promise<unknown>
  remove: (entry: AccessEntry<R>) => Promise<unknown>
  onClose: () => void
}

type State<R extends string> = { entries: AccessEntry<R>[]; query: string; role: R }

function keyOf(grantee: Grantee): string {
  return `${grantee.kind}${grantee.id}`
}

function Matches({ query, existing, noMatches, onPick }: { query: string; existing: ReadonlySet<string>; noMatches: string; onPick: (grantee: Grantee) => void }) {
  const targets = useResource(targetsCache, query, loaders.targets(query))
  const people = targets.people.filter((person) => !existing.has(`user${person.id}`))
  const groups = targets.groups.filter((group) => !existing.has(`group${group.id}`))
  if (people.length + groups.length === 0) return <Typography color="text.secondary" sx={{ py: 1.5 }}>{noMatches}</Typography>
  return (
    <List dense sx={{ maxHeight: 200, overflow: 'auto' }}>
      {people.map((person) => (
        <ListItem key={`u${person.id}`} disablePadding>
          <ListAction variant="rounded" onClick={() => onPick({ kind: 'user', id: person.id })}>
            <ListItemAvatar><Avatar name={person.displayName} id={person.id} size={32} /></ListItemAvatar>
            <ListItemText primary={person.displayName} secondary={person.username} />
          </ListAction>
        </ListItem>
      ))}
      {groups.map((group) => (
        <ListItem key={`g${group.id}`} disablePadding>
          <ListAction variant="rounded" onClick={() => onPick({ kind: 'group', id: group.id })}>
            <ListItemText primary={group.name} />
          </ListAction>
        </ListItem>
      ))}
    </List>
  )
}

export function AccessDialog<R extends string>(props: AccessDialogProps<R>) {
  const { labels, roles } = props
  const [state, patch] = useReducer((current: State<R>, change: Partial<State<R>>): State<R> => ({ ...current, ...change }), { entries: [], query: '', role: props.defaultRole })
  const fail = () => notifyError(labels.failed)
  useLoadOnChange(props.title, () => void props.load().then((entries) => patch({ entries }), fail))
  const options = roles.map((role) => ({ value: role.value, label: role.label, text: role.label, description: role.description }))
  const existing = new Set(state.entries.map((entry) => keyOf(entry.grantee)))
  const searching = state.query.trim() !== ''
  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : props.onClose())} title={props.title} width={520} actions={<Button variant="filled" onClick={props.onClose}>{labels.done}</Button>}>
      <Box sx={{ display: 'flex', gap: 1, alignItems: 'flex-start', mt: 1 }}>
        <TextField filled label={labels.add} value={state.query} autoComplete="off" onChange={(event) => patch({ query: event.target.value })} />
        {searching ? <Box sx={{ pt: 1 }}><Select label={labels.role} value={state.role} options={options} onChange={(role) => patch({ role })} /></Box> : null}
      </Box>
      {searching ? (
        <Suspense fallback={<Typography color="text.secondary" sx={{ py: 1.5 }}>{labels.loading}</Typography>}>
          <Matches
            query={state.query.trim()}
            existing={existing}
            noMatches={labels.noMatches}
            onPick={(grantee) => void props.add(grantee, state.role).then((entry) => patch({ entries: [...state.entries, entry], query: '' }), fail)}
          />
        </Suspense>
      ) : null}
      <List sx={{ mt: 1 }}>
        {state.entries.map((entry) => (
          <ListItem key={entry.id} disableGutters secondaryAction={
            <Select<string>
              label={labels.role}
              value={entry.role}
              options={[...options, { value: 'remove', label: labels.remove, text: labels.remove, description: undefined }]}
              onChange={(next) => {
                if (next === 'remove') void props.remove(entry).then(() => patch({ entries: state.entries.filter((item) => item.id !== entry.id) }), fail)
                else {
                  const role = roles.find((candidate) => candidate.value === next)
                  if (role) void props.update(entry, role.value).then(() => patch({ entries: state.entries.map((item) => (item.id === entry.id ? { ...item, role: role.value } : item)) }), fail)
                }
              }}
            />
          }>
            <ListItemAvatar><Avatar name={entry.name} id={entry.grantee.id} size={36} /></ListItemAvatar>
            <ListItemText primary={entry.name} secondary={entry.subtitle} />
          </ListItem>
        ))}
      </List>
    </Dialog>
  )
}
