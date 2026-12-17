import type { FileEntry, Role, ShareView } from '@/types/api'
import { httpApi } from '@/http/client'
import { useT } from '@/i18n'
import { failureText } from '@/i18n/serverErrors'
import { Avatar } from '@/ui/Avatar'
import { Select } from '@/ui/kit'
import { notifyError } from '@/ui/hooks/snackbar'
import { GroupBadge } from './GroupBadge'
import { roleOptions } from './roles'
import type { ShareList } from './useShareList'

function Row({ share, list }: { share: ShareView; list: ShareList }) {
  const t = useT()
  const { grantee } = share
  if (grantee.kind === 'link') return null
  const name = grantee.kind === 'user' ? grantee.person.displayName : grantee.name
  const fail = (failure: unknown) => notifyError(failureText(t, failure))
  const change = (value: string) => {
    if (value === 'remove') {
      httpApi.deleteShare(share.id).then(() => list.remove(share.id), fail)
      return
    }
    const role: Role = value === 'editor' ? 'editor' : 'viewer'
    httpApi.updateShare(share.id, { role, expiresAt: share.expiresAt, password: { kind: 'keep' } }).then(list.replace, fail)
  }
  return (
    <li className="flex h-12 items-center gap-3">
      {grantee.kind === 'user' ? <Avatar name={name} id={grantee.person.id} size={32} /> : <GroupBadge />}
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm">{name}</p>
        <p className="truncate text-xs text-muted-foreground">{grantee.kind === 'user' ? grantee.person.username : t('share.group')}</p>
      </div>
      <Select
        label={t('share.roleFor', { name })}
        value={share.role}
        onChange={change}
        options={[...roleOptions(t), { value: 'remove', label: t('share.remove'), text: t('share.remove') }]}
      />
    </li>
  )
}

export function AccessList({ entry, list }: { entry: FileEntry; list: ShareList }) {
  const t = useT()
  return (
    <section aria-labelledby="share-access-title">
      <h3 id="share-access-title" className="mb-1 text-sm font-semibold">
        {t('share.peopleWithAccess')}
      </h3>
      <ul className="p-0 p-0">
        <li className="flex h-12 items-center gap-3">
          <Avatar name={entry.owner.displayName} id={entry.owner.id} size={32} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm">{entry.owner.displayName}</p>
            <p className="truncate text-xs text-muted-foreground">{entry.owner.username}</p>
          </div>
          <span className="text-sm text-muted-foreground">{t('share.owner')}</span>
        </li>
        {list.shares.map((share) => (
          <Row key={share.id} share={share} list={list} />
        ))}
      </ul>
    </section>
  )
}
