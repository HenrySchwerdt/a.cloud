import type { AddressBookView, CollectionShare, ShareRole } from '@/types/api'
import { AccessDialog, type AccessEntry } from '@/features/share'
import { contactsApi } from '../data/contactsApi'
import { useContactsT } from '../messages'

const ROLES = ['view', 'edit', 'manage'] as const

function entryOf(share: CollectionShare): AccessEntry<ShareRole> {
  return share.grantee.kind === 'user'
    ? { id: share.id, role: share.role, grantee: { kind: 'user', id: share.grantee.person.id }, name: share.grantee.person.displayName }
    : { id: share.id, role: share.role, grantee: { kind: 'group', id: share.grantee.id }, name: share.grantee.name }
}

export function BookShareDialog({ book, onClose }: { book: AddressBookView; onClose: () => void }) {
  const t = useContactsT()
  return (
    <AccessDialog
      title={t('con.share.title', { name: book.name })}
      roles={ROLES.map((role) => ({ value: role, label: t(`con.share.role.${role}`), description: t(`con.share.role.${role}.hint`) }))}
      defaultRole="view"
      labels={{ add: t('con.share.add'), role: t('con.share.role'), done: t('con.share.done'), remove: t('con.share.remove'), noMatches: t('con.share.noMatches'), loading: t('con.share.loading'), failed: t('con.share.failed') }}
      load={() => contactsApi.shares(book.id).then((shares) => shares.map(entryOf))}
      add={(grantee, role) => contactsApi.createShare(book.id, { grantee, role }).then(entryOf)}
      update={(entry, role) => contactsApi.updateShare(entry.id, role)}
      remove={(entry) => contactsApi.removeShare(entry.id)}
      onClose={onClose}
    />
  )
}
