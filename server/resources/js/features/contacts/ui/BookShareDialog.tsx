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
import { notifyError } from '@/ui/hooks/snackbar'
import { contactsApi } from '../data/contactsApi'
import { useContactsT } from '../messages'
import { UsersIcon } from 'lucide-react'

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
  const [shares, setShares] = useReducer((_: CollectionShare[], next: CollectionShare[]) => next, [])
  const fail = () => notifyError(t('con.share.failed'))
  useLoadOnChange(book.id, () => void contactsApi.shares(book.id).then(setShares, fail))
  const options = ROLES.map((role) => ({ value: role, label: t(`con.share.role.${role}`), text: t(`con.share.role.${role}`), description: t(`con.share.role.${role}.hint`) }))
  const taken = new Set(shares.flatMap((share) => (share.grantee.kind === 'group' ? [share.grantee.id] : [])))
  const members = shares.flatMap((share) => (share.grantee.kind === 'user' ? [share.grantee.person.username] : []))
  const add = (grantee: { kind: 'user' | 'group'; id: number }) => void contactsApi.createShare(book.id, { grantee, role: 'view' }).then((created) => setShares([...shares, created]), fail)
  const change = (share: CollectionShare, next: string) => {
    if (next === REMOVE) void contactsApi.removeShare(share.id).then(() => setShares(shares.filter((other) => other.id !== share.id)), fail)
    else if (isRole(next)) void contactsApi.updateShare(share.id, next).then(() => setShares(shares.map((other) => (other.id === share.id ? { ...other, role: next } : other))), fail)
  }
  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : onClose())} title={t('con.share.title', { name: book.name })} width={520} actions={<Button variant="filled" onClick={onClose}>{t('con.share.done')}</Button>}>
      <div className="flex flex-col gap-3">
        <PersonPicker chosen={[]} exclude={members} onChange={([person]) => (person ? add({ kind: 'user', id: Number(person.id.replace('user-', '')) }) : undefined)} useMatches={useTargetPeople} label={t('con.share.add')} placeholder={t('con.share.add')} removeLabel={(name) => name} />
        <Suspense fallback={null}>
          <div>
            <GroupMenu taken={taken} onPick={(id) => add({ kind: 'group', id })} label={t('con.share.addGroup')} />
          </div>
        </Suspense>
        <ul className="flex flex-col border-t border-border pt-1">
          {shares.map((share) => (
            <li key={share.id} className="flex h-row items-center gap-2">
              <Avatar name={nameOf(share)} size={24} />
              <span className="min-w-0 flex-1 truncate text-sm">{nameOf(share)}</span>
              <Select<string>
                label={t('con.share.role')}
                value={share.role}
                options={[...options, { value: REMOVE, label: t('con.share.remove'), text: t('con.share.remove') }]}
                onChange={(next) => change(share, next)}
              />
            </li>
          ))}
        </ul>
      </div>
    </Dialog>
  )
}
