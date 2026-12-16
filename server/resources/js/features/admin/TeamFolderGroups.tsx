import { useState } from 'react'
import { router } from '@inertiajs/react'
import type { GroupView, TeamFolderView, TeamRole } from '@/types/api'
import { useT } from '@/i18n'
import { Button, IconButton } from '@/ui/Button'
import { SelectField } from '@/ui/Fields'
import { XIcon } from 'lucide-react'

const keep = { preserveScroll: true, preserveState: true } as const
const ROLES: TeamRole[] = ['viewer', 'editor', 'manager']

function isRole(value: string): value is TeamRole {
  return value === 'viewer' || value === 'editor' || value === 'manager' || value === 'custom'
}

const LABELS = {
  viewer: 'admin.teams.role.viewer',
  editor: 'admin.teams.role.editor',
  manager: 'admin.teams.role.manager',
  custom: 'admin.teams.role.custom',
} as const

function RoleSelect({ value, label, onChange }: { value: TeamRole; label: string; onChange: (role: TeamRole) => void }) {
  const t = useT()
  return (
    <SelectField
      label={label}
      value={value}
      onChange={(event) => {
        if (isRole(event.target.value)) onChange(event.target.value)
      }}
    >
      {value === 'custom' ? (
        <option value="custom" disabled>
          {t('admin.teams.role.custom')}
        </option>
      ) : null}
      {ROLES.map((role) => (
        <option key={role} value={role}>
          {t(LABELS[role])}
        </option>
      ))}
    </SelectField>
  )
}

export function TeamFolderGroups({ folder, groups }: { folder: TeamFolderView; groups: GroupView[] }) {
  const t = useT()
  const [groupId, setGroupId] = useState<number | ''>('')
  const [role, setRole] = useState<TeamRole>('editor')
  const free = groups.filter((group) => !folder.groups.some((granted) => granted.groupId === group.id))
  return (
    <section aria-label={t('admin.teams.groups')} className="grid gap-3">
      <div>
        <h3 className="text-base font-semibold">{t('admin.teams.groups')}</h3>
        <p className="text-sm text-muted-foreground">{t('admin.teams.groupsBody')}</p>
      </div>
      {folder.groups.length === 0 ? <p className="text-sm text-muted-foreground">{t('admin.teams.noGroups')}</p> : null}
      {folder.groups.map((granted) => (
        <div key={granted.groupId} className="flex items-end gap-2">
          <p className="flex-1 pb-1.5 text-base">{granted.name}</p>
          <div className="w-40"><RoleSelect value={granted.role} label={t('admin.teams.role')} onChange={(next) => router.put(`/admin/team-folders/${folder.id}/groups`, { groupId: granted.groupId, role: next }, keep)} /></div>
          <IconButton icon={XIcon} label={t('admin.teams.removeGroup', { name: granted.name })} onClick={() => router.delete(`/admin/team-folders/${folder.id}/groups/${granted.groupId}`, keep)} />
        </div>
      ))}
      <div className="flex items-end gap-2">
        <div className="flex-1"><SelectField label={t('admin.teams.addGroup')} value={groupId} onChange={(event) => setGroupId(Number(event.target.value))}>
          <option value="" disabled>
            —
          </option>
          {free.map((group) => (
            <option key={group.id} value={group.id}>
              {group.name}
            </option>
          ))}
        </SelectField></div>
        <div className="w-40"><RoleSelect value={role} label={t('admin.teams.role')} onChange={setRole} /></div>
        <Button variant="outlined" disabled={groupId === ''} onClick={() => router.put(`/admin/team-folders/${folder.id}/groups`, { groupId, role }, { ...keep, onSuccess: () => setGroupId('') })}>
          {t('admin.teams.add')}
        </Button>
      </div>
    </section>
  )
}
