import { useState } from 'react'
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import FormControlLabel from '@mui/material/FormControlLabel'
import Radio from '@mui/material/Radio'
import RadioGroup from '@mui/material/RadioGroup'
import { useEnv } from '../state/env'
import type { Scope } from '../engine/series'

type Props = { open: boolean; heading: string; onChoose: (scope: Scope) => void; onCancel: () => void }

export function ScopeDialog({ open, heading, onChoose, onCancel }: Props) {
  const { t } = useEnv()
  const [scope, setScope] = useState<Scope>('this')
  return (
    <Dialog open={open} onClose={onCancel} maxWidth="xs" fullWidth aria-labelledby="scope-title">
      <DialogTitle id="scope-title">{heading}</DialogTitle>
      <DialogContent>
        <RadioGroup value={scope} onChange={(event) => setScope(event.target.value === 'all' ? 'all' : event.target.value === 'following' ? 'following' : 'this')}>
          <FormControlLabel value="this" control={<Radio />} label={t('cal.scope.this')} />
          <FormControlLabel value="following" control={<Radio />} label={t('cal.scope.following')} />
          <FormControlLabel value="all" control={<Radio />} label={t('cal.scope.all')} />
        </RadioGroup>
      </DialogContent>
      <DialogActions>
        <Button onClick={onCancel}>{t('cal.cancel')}</Button>
        <Button variant="contained" onClick={() => onChoose(scope)}>
          {t('cal.scope.confirm')}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
