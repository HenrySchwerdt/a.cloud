import { useState } from 'react'
import { router } from '@inertiajs/react'
import Button from '@mui/material/Button'
import FormControl from '@mui/material/FormControl'
import InputLabel from '@mui/material/InputLabel'
import MenuItem from '@mui/material/MenuItem'
import Select from '@mui/material/Select'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { GroupView, TeamFolderView, TeamRole } from '@/types/api'
import { useT } from '@/i18n'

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
    <FormControl size="small" sx={{ minWidth: 150 }}>
      <InputLabel>{label}</InputLabel>
      <Select value={value} label={label} onChange={(event) => (isRole(event.target.value) ? onChange(event.target.value) : undefined)}>
        {value === 'custom' ? (
          <MenuItem value="custom" disabled>
            {t('admin.teams.role.custom')}
          </MenuItem>
        ) : null}
        {ROLES.map((role) => (
          <MenuItem key={role} value={role}>
            {t(LABELS[role])}
          </MenuItem>
        ))}
      </Select>
    </FormControl>
  )
}

export function TeamFolderGroups({ folder, groups }: { folder: TeamFolderView; groups: GroupView[] }) {
  const t = useT()
  const [groupId, setGroupId] = useState<number | ''>('')
  const [role, setRole] = useState<TeamRole>('editor')
  const free = groups.filter((group) => !folder.groups.some((granted) => granted.groupId === group.id))
  return (
    <Stack spacing={2}>
      <Typography variant="subtitle1" component="h3">
        {t('admin.teams.groups')}
      </Typography>
      {folder.groups.length === 0 ? <Typography color="text.secondary">{t('admin.teams.noGroups')}</Typography> : null}
      {folder.groups.map((granted) => (
        <Stack key={granted.groupId} direction="row" spacing={2} sx={{ alignItems: 'center' }}>
          <Typography sx={{ minWidth: 160 }}>{granted.name}</Typography>
          <RoleSelect value={granted.role} label={t('admin.teams.role')} onChange={(next) => router.put(`/admin/team-folders/${folder.id}/groups`, { groupId: granted.groupId, role: next }, keep)} />
          <Button color="error" onClick={() => router.delete(`/admin/team-folders/${folder.id}/groups/${granted.groupId}`, keep)}>
            {t('admin.teams.removeGroup', { name: granted.name })}
          </Button>
        </Stack>
      ))}
      <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
        <FormControl size="small" sx={{ minWidth: 200 }}>
          <InputLabel>{t('admin.teams.addGroup')}</InputLabel>
          <Select value={groupId} label={t('admin.teams.addGroup')} onChange={(event) => setGroupId(Number(event.target.value))}>
            {free.map((group) => (
              <MenuItem key={group.id} value={group.id}>
                {group.name}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
        <RoleSelect value={role} label={t('admin.teams.role')} onChange={setRole} />
        <Button
          variant="outlined"
          disabled={groupId === ''}
          onClick={() => router.put(`/admin/team-folders/${folder.id}/groups`, { groupId, role }, { ...keep, onSuccess: () => setGroupId('') })}
        >
          {t('admin.teams.add')}
        </Button>
      </Stack>
    </Stack>
  )
}
