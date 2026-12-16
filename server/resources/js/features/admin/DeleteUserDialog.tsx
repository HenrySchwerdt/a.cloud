import { Suspense, useState } from 'react'
import { router } from '@inertiajs/react'
import { Button } from '@/ui/Button'
import { Dialog } from '@/ui/Dialog'
import { SelectField } from '@/ui/Fields'
import { RadioChoices } from '@/ui/kit'
import Typography from '@mui/material/Typography'
import type { AdminUser, DeletionMode, TeamFolderView } from '@/types/api'
import { useT } from '@/i18n'
import { DeletionPlan } from './DeletionPlan'

type Props = { user: AdminUser; users: AdminUser[]; teams: TeamFolderView[]; onClose: () => void }

function isMode(value: string): value is DeletionMode {
  return value === 'keep' || value === 'user' || value === 'team'
}

export function DeleteUserDialog({ user, users, teams, onClose }: Props) {
  const t = useT()
  const [mode, setMode] = useState<DeletionMode>('keep')
  const [target, setTarget] = useState<number | ''>('')
  const options = mode === 'user' ? users.filter((other) => other.id !== user.id && !other.isDisabled).map((other) => ({ id: other.id, label: other.displayName })) : teams.map((team) => ({ id: team.id, label: team.name }))
  const ready = mode === 'keep' || target !== ''
  const remove = () =>
    router.delete(`/admin/users/${user.id}`, {
      data: { mode, targetId: mode === 'keep' || target === '' ? null : target },
      preserveScroll: true,
      onSuccess: onClose,
    })
  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose() }} title={t('admin.users.deleteTitle', { name: user.displayName })}
      actions={<><Button onClick={onClose}>{t('common.cancel')}</Button><Button variant="danger" disabled={!ready} onClick={remove}>{t('admin.users.delete')}</Button></>}>
      <Suspense fallback={<Typography color="text.secondary">{t('common.loading')}</Typography>}>
        <DeletionPlan id={user.id} />
      </Suspense>
      <RadioChoices label={t('admin.users.deleteTitle', { name: user.displayName })} value={mode}
        onChange={(next) => { if (isMode(next)) { setMode(next); setTarget('') } }}
        options={[{ id: 'keep', label: t('admin.users.fate.keep') }, { id: 'user', label: t('admin.users.fate.user') }, { id: 'team', label: t('admin.users.fate.team') }]} />
      {mode === 'keep' ? null : (
        <SelectField label={t('admin.users.fate.target')} value={target} onChange={(event) => setTarget(Number(event.target.value))}>
          {target === '' ? <option value="" disabled>—</option> : null}
          {options.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
        </SelectField>
      )}
    </Dialog>
  )
}
