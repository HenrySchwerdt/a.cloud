import { useReducer } from 'react'
import Box from '@mui/material/Box'
import ButtonBase from '@mui/material/ButtonBase'
import Typography from '@mui/material/Typography'
import { HttpFailure } from '@/http/client'
import { useT } from '@/i18n'
import { failureText } from '@/i18n/serverErrors'
import { Button } from '@/ui/Button'
import { Dialog } from '@/ui/Dialog'
import { TextField } from '@/ui/Fields'
import { calendarsApi } from '../data/calendars'
import type { CalendarInfo } from '../engine/model'
import { useEnv } from '../state/env'
import { EVENT_COLORS } from './palette'

export type ManageTarget = { kind: 'create' } | { kind: 'edit'; calendar: CalendarInfo } | { kind: 'delete'; calendar: CalendarInfo }

type State = { name: string; color: string; error: string | null; busy: boolean }
const merge = (state: State, change: Partial<State>): State => ({ ...state, ...change })

export function CalendarManager({ target, onClose }: { target: ManageTarget; onClose: () => void }) {
  const { store, t } = useEnv()
  const product = useT()
  const own = target.kind === 'create' ? null : target.calendar
  const [state, patch] = useReducer(merge, { name: own?.name ?? '', color: own?.color ?? '#039be5', error: null, busy: false })
  const refresh = () => calendarsApi.list().then((calendars) => store.setCalendars(calendars))
  const done = () => refresh().then(onClose)
  const fail = (cause: unknown) => patch({ busy: false, error: cause instanceof HttpFailure ? failureText(product, cause) : t('cal.toast.failed') })
  const save = () => {
    patch({ busy: true, error: null })
    const request = target.kind === 'edit' ? calendarsApi.update(target.calendar.id, { name: state.name.trim(), color: state.color }) : calendarsApi.create({ name: state.name.trim(), color: state.color, timeZone: null })
    request.then(done, fail)
  }
  if (target.kind === 'delete') {
    return (
      <Dialog
        open
        onOpenChange={(open) => (open ? undefined : onClose())}
        title={t('cal.manage.deleteTitle', { name: target.calendar.name })}
        description={t('cal.manage.deleteBody')}
        actions={
          <>
            <Button onClick={onClose}>{t('cal.cancel')}</Button>
            <Button variant="danger" disabled={state.busy} onClick={() => calendarsApi.remove(target.calendar.id).then(done, fail)}>
              {t('cal.delete')}
            </Button>
          </>
        }
      >
        {state.error ? <Typography color="error" role="alert">{state.error}</Typography> : null}
      </Dialog>
    )
  }
  return (
    <Dialog
      open
      onOpenChange={(open) => (open ? undefined : onClose())}
      title={target.kind === 'create' ? t('cal.manage.create') : t('cal.manage.edit')}
      width={420}
      actions={
        <>
          <Button onClick={onClose}>{t('cal.cancel')}</Button>
          <Button variant="filled" disabled={state.busy || state.name.trim() === ''} onClick={save}>
            {t('cal.save')}
          </Button>
        </>
      }
    >
      <Box sx={{ display: 'grid', gap: 2, pt: 1 }}>
        <TextField label={t('cal.manage.name')} value={state.name} onChange={(event) => patch({ name: event.target.value })} autoFocus error={state.error} />
        <Box role="radiogroup" aria-label={t('cal.manage.color')} sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
          {EVENT_COLORS.map((color) => (
            <ButtonBase
              key={color.id}
              role="radio"
              aria-checked={state.color === color.hex}
              aria-label={color.id}
              onClick={() => patch({ color: color.hex })}
              sx={{ width: 32, height: 32, borderRadius: '50%', backgroundColor: color.hex, outline: state.color === color.hex ? '3px solid' : 'none', outlineColor: 'primary.main', outlineOffset: 2 }}
            />
          ))}
        </Box>
      </Box>
    </Dialog>
  )
}
