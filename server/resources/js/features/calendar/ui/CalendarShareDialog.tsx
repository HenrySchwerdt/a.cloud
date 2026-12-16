import type { CollectionShare, ShareRole } from '@/types/api'
import { AccessDialog, type AccessEntry } from '@/features/share'
import { useEnv } from '../state/env'
import { sharesApi } from '../data/shares'
import type { CalendarInfo } from '../engine/model'

const ROLES: readonly ShareRole[] = ['busy', 'view', 'edit', 'manage']

function entryOf(share: CollectionShare): AccessEntry<ShareRole> {
  return share.grantee.kind === 'user'
    ? { id: share.id, role: share.role, grantee: { kind: 'user', id: share.grantee.person.id }, name: share.grantee.person.displayName }
    : { id: share.id, role: share.role, grantee: { kind: 'group', id: share.grantee.id }, name: share.grantee.name }
}

export function CalendarShareDialog({ calendar, onClose }: { calendar: CalendarInfo; onClose: () => void }) {
  const { t } = useEnv()
  return (
    <AccessDialog
      title={t('cal.share.title', { name: calendar.name })}
      roles={ROLES.map((role) => ({ value: role, label: t(`cal.share.role.${role}`), description: t(`cal.share.role.${role}.hint`) }))}
      defaultRole="view"
      labels={{ add: t('cal.share.add'), role: t('cal.share.role'), done: t('cal.share.done'), remove: t('cal.share.remove'), noMatches: t('cal.share.noMatches'), loading: t('cal.loading'), failed: t('cal.share.failed') }}
      load={() => sharesApi.list(calendar.id).then((shares) => shares.map(entryOf))}
      add={(grantee, role) => sharesApi.create(calendar.id, { grantee, role }).then(entryOf)}
      update={(entry, role) => sharesApi.update(entry.id, role)}
      remove={(entry) => sharesApi.remove(entry.id)}
      onClose={onClose}
    />
  )
}
