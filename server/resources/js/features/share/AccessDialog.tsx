import { useReducer } from 'react'
import { Avatar } from '@/ui/Avatar'
import { Button } from '@/ui/Button'
import { Dialog } from '@/ui/Dialog'
import { TextField } from '@/ui/Fields'
import { RowButton, Select } from '@/ui/kit'
import { useLoadOnChange } from '@/ui/hooks/useLoadOnChange'
import { notifyError } from '@/ui/hooks/snackbar'
import { useShareTargets } from './useShareTargets'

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

function Matches({ query, existing, noMatches, loading, onPick }: { query: string; existing: ReadonlySet<string>; noMatches: string; loading: string; onPick: (grantee: Grantee) => void }) {
  const targets = useShareTargets(query)
  const people = targets.people.filter((person) => !existing.has(`user${person.id}`))
  const groups = targets.groups.filter((group) => !existing.has(`group${group.id}`))
  if (people.length + groups.length === 0) return <p className="py-3 text-sm text-muted-foreground">{noMatches || loading}</p>
  return (
    <ul className="p-0 scroll-thin max-h-52 overflow-y-auto">
      {people.map((person) => (
        <li key={`u${person.id}`}>
          <RowButton className="h-12 gap-3 px-2" onClick={() => onPick({ kind: 'user', id: person.id })}>
            <Avatar name={person.displayName} id={person.id} size={32} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm">{person.displayName}</span>
              <span className="block truncate text-xs text-muted-foreground">{person.username}</span>
            </span>
          </RowButton>
        </li>
      ))}
      {groups.map((group) => (
        <li key={`g${group.id}`}>
          <RowButton className="h-10 px-2" onClick={() => onPick({ kind: 'group', id: group.id })}>
            <span className="truncate text-sm">{group.name}</span>
          </RowButton>
        </li>
      ))}
    </ul>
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
      <div className="mt-1 flex items-end gap-2">
        <TextField label={labels.add} value={state.query} autoComplete="off" onChange={(event) => patch({ query: event.target.value })} />
        {searching ? <Select label={labels.role} value={state.role} options={options} onChange={(role) => patch({ role })} field /> : null}
      </div>
      {searching ? (
        <Matches
          query={state.query.trim()}
          existing={existing}
          noMatches={labels.noMatches}
          loading={labels.loading}
          onPick={(grantee) => void props.add(grantee, state.role).then((entry) => patch({ entries: [...state.entries, entry], query: '' }), fail)}
        />
      ) : null}
      <ul className="p-0 mt-2">
        {state.entries.map((entry) => (
          <li key={entry.id} className="flex h-12 items-center gap-3">
            <Avatar name={entry.name} id={entry.grantee.id} size={32} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm">{entry.name}</p>
              {entry.subtitle ? <p className="truncate text-xs text-muted-foreground">{entry.subtitle}</p> : null}
            </div>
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
          </li>
        ))}
      </ul>
    </Dialog>
  )
}
