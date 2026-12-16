import { Suspense, useState } from 'react'
import { router } from '@inertiajs/react'
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import FormControl from '@mui/material/FormControl'
import FormControlLabel from '@mui/material/FormControlLabel'
import InputLabel from '@mui/material/InputLabel'
import MenuItem from '@mui/material/MenuItem'
import Radio from '@mui/material/Radio'
import RadioGroup from '@mui/material/RadioGroup'
import Select from '@mui/material/Select'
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
    <Dialog open onClose={onClose} fullWidth maxWidth="sm" aria-labelledby="delete-user-title">
      <DialogTitle id="delete-user-title">{t('admin.users.deleteTitle', { name: user.displayName })}</DialogTitle>
      <DialogContent>
        <Suspense fallback={<Typography color="text.secondary">{t('common.loading')}</Typography>}>
          <DeletionPlan id={user.id} />
        </Suspense>
        <RadioGroup
          value={mode}
          onChange={(event) => {
            if (isMode(event.target.value)) {
              setMode(event.target.value)
              setTarget('')
            }
          }}
          sx={{ mt: 2 }}
        >
          <FormControlLabel value="keep" control={<Radio />} label={t('admin.users.fate.keep')} />
          <FormControlLabel value="user" control={<Radio />} label={t('admin.users.fate.user')} />
          <FormControlLabel value="team" control={<Radio />} label={t('admin.users.fate.team')} />
        </RadioGroup>
        {mode === 'keep' ? null : (
          <FormControl fullWidth size="small" sx={{ mt: 1 }}>
            <InputLabel>{t('admin.users.fate.target')}</InputLabel>
            <Select value={target} label={t('admin.users.fate.target')} onChange={(event) => setTarget(Number(event.target.value))}>
              {options.map((option) => (
                <MenuItem key={option.id} value={option.id}>
                  {option.label}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{t('common.cancel')}</Button>
        <Button color="error" variant="contained" disabled={!ready} onClick={remove}>
          {t('admin.users.delete')}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
