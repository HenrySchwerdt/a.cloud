import { Suspense, useReducer } from 'react'
import type { AddressBookView, CollectionShare } from '@/types/api'
import { useResource } from '@/http/resource'
import { loaders, targetsCache, useTargetPeople } from '@/http/resources'
import { Avatar } from '@/ui/Avatar'
import { Button } from '@/ui/Button'
import { Dialog } from '@/ui/Dialog'
import { Menu } from '@/ui/Menu'
import { PersonPicker } from '@/ui/PersonPicker'
import { Select } from '@/ui/kit'
import { useLoadOnChange } from '@/ui/hooks/useLoadOnChange'
import { IconButton } from '@/ui/Button'
import { notifyError } from '@/ui/hooks/snackbar'
import { contactsApi } from '../data/contactsApi'
import { isForbidden } from '../data/errors'
import { useContactsT } from '../messages'
import { UsersIcon, XIcon } from 'lucide-react'

type Load = { phase: 'loading' | 'denied' | 'error' } | { phase: 'ready'; shares: CollectionShare[] }

const ROLES = ['view', 'edit', 'manage'] as const
const REMOVE = 'remove'

function isRole(value: string): value is (typeof ROLES)[number] {
  return ROLES.some((role) => role === value)
}

function nameOf(share: CollectionShare): string {
  return share.grantee.kind === 'user' ? share.grantee.person.displayName : share.grantee.name
}

function GroupMenu({ taken, onPick, label }: { taken: ReadonlySet<number>; onPick: (id: number) => void; label: string }) {
  const groups = useResource(targetsCache, '', loaders.targets('')).groups.filter((group) => !taken.has(group.id))
  if (groups.length === 0) return null
  return <Menu trigger={<Button variant="outlined" icon={UsersIcon}>{label}</Button>} entries={groups.map((group) => ({ id: String(group.id), label: group.name, onSelect: () => onPick(group.id) }))} />
}

export function BookShareDialog({ book, onClose }: { book: AddressBookView; onClose: () => void }) {
  const t = useContactsT()
  const [state, setState] = useReducer((_: Load, next: Load) => next, { phase: 'loading' })
  const shares = state.phase === 'ready' ? state.shares : []
  const setShares = (next: CollectionShare[]) => setState({ phase: 'ready', shares: next })
  const fail = () => notifyError(t('con.share.failed'))
  const load = () => {
    setState({ phase: 'loading' })
    void contactsApi.shares(book.id).then(setShares, (cause: unknown) => setState({ phase: isForbidden(cause) ? 'denied' : 'error' }))
  }
  useLoadOnChange(book.id, load)
  const options = ROLES.map((role) => ({ value: role, label: t(`con.share.role.${role}`), text: t(`con.share.role.${role}`), description: t(`con.share.role.${role}.hint`) }))
  const taken = new Set(shares.flatMap((share) => (share.grantee.kind === 'group' ? [share.grantee.id] : [])))
  const members = shares.flatMap((share) => (share.grantee.kind === 'user' ? [share.grantee.person.username] : []))
  const add = (grantee: { kind: 'user' | 'group'; id: number }) => void contactsApi.createShare(book.id, { grantee, role: 'view' }).then((created) => setShares([...shares, created]), fail)
  const change = (share: CollectionShare, next: string) => {
    if (next === REMOVE) void contactsApi.removeShare(share.id).then(() => setShares(shares.filter((other) => other.id !== share.id)), fail)
    else if (isRole(next)) void contactsApi.updateShare(share.id, next).then(() => setShares(shares.map((other) => (other.id === share.id ? { ...other, role: next } : other))), fail)
  }
  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : onClose())} title={t('con.share.title', { name: book.name })} description={t('con.share.who')} width={520} actions={<Button variant="filled" onClick={onClose}>{t('con.share.done')}</Button>}>
      {state.phase === 'denied' ? (
        <p role="alert" className="text-sm text-muted-foreground">{t('con.share.denied')}</p>
      ) : state.phase === 'error' ? (
        <div role="alert" className="flex flex-col items-start gap-2">
          <p className="text-sm text-destructive">{t('con.share.loadFailed')}</p>
          <Button variant="outlined" onClick={load}>{t('con.retry')}</Button>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <PersonPicker chosen={[]} exclude={members} onChange={([person]) => (person ? add({ kind: 'user', id: Number(person.id.replace('user-', '')) }) : undefined)} useMatches={useTargetPeople} label={t('con.share.add')} placeholder={t('con.share.add')} removeLabel={(name) => name} />
          <Suspense fallback={null}>
            <div>
              <GroupMenu taken={taken} onPick={(id) => add({ kind: 'group', id })} label={t('con.share.addGroup')} />
            </div>
          </Suspense>
          <ul aria-label={t('con.share.who')} aria-busy={state.phase === 'loading'} className="flex flex-col border-t border-border pt-1">
            <li className="flex h-row items-center gap-2 text-sm text-muted-foreground">
              <Avatar name={book.owner ?? t('con.share.you')} size={24} />
              <span className="min-w-0 flex-1 truncate">{book.owner ?? t('con.share.you')}</span>
              <span className="px-2 text-xs">{t('con.share.owner')}</span>
            </li>
            {state.phase === 'loading' ? <li className="flex h-row items-center text-sm text-muted-foreground" role="status">{t('con.share.loading')}</li> : null}
            {state.phase === 'ready' && shares.length === 0 ? <li className="flex h-row items-center text-sm text-muted-foreground">{t('con.share.empty')}</li> : null}
            {shares.map((share) => (
              <li key={share.id} className="flex h-row items-center gap-2">
                {share.grantee.kind === 'group' ? <span className="flex size-6 items-center justify-center text-muted-foreground"><UsersIcon className="size-4" aria-hidden /></span> : <Avatar name={nameOf(share)} size={24} />}
                <span className="min-w-0 flex-1 truncate text-sm">{nameOf(share)}</span>
                <Select<string>
                  label={t('con.share.role')}
                  value={share.role}
                  options={options}
                  onChange={(next) => change(share, next)}
                />
                <IconButton small icon={XIcon} label={t('con.share.removeFor', { name: nameOf(share) })} onClick={() => change(share, REMOVE)} />
              </li>
            ))}
          </ul>
        </div>
      )}
    </Dialog>
  )
}
