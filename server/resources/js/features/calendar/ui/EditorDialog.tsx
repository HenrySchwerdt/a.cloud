import Autocomplete from '@mui/material/Autocomplete'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import FormControlLabel from '@mui/material/FormControlLabel'
import MenuItem from '@mui/material/MenuItem'
import Switch from '@mui/material/Switch'
import TextField from '@mui/material/TextField'
import { useIsPhone } from '@/ui/hooks/useMediaQuery'
import { calendarLabel } from './calendarNames'
import { useEnv } from '../state/env'
import type { EditorDraft, RepeatChoice } from '../state/editorDraft'
import type { CalendarInfo, Person } from '../engine/model'

type Props = {
  draft: EditorDraft
  calendars: readonly CalendarInfo[]
  people: readonly Person[]
  editing: boolean
  repeatLocked: boolean
  onChange: (draft: EditorDraft) => void
  onSave: () => void
  onClose: () => void
}

const REPEATS: readonly RepeatChoice[] = ['none', 'daily', 'weekdays', 'weekly', 'biweekly', 'monthly', 'yearly']

export function EditorDialog({ draft, calendars, people, editing, repeatLocked, onChange, onSave, onClose }: Props) {
  const { t, myEmail } = useEnv()
  const phone = useIsPhone()
  const set = (patch: Partial<EditorDraft>) => onChange({ ...draft, ...patch })
  const field = (key: 'title' | 'location' | 'description') => ({ value: draft[key], onChange: (event: { target: { value: string } }) => set({ [key]: event.target.value }) })
  const writable = calendars.filter((calendar) => calendar.rights.mayWriteAll)
  return (
    <Dialog open onClose={onClose} fullScreen={phone} maxWidth="sm" fullWidth aria-labelledby="editor-title">
      <DialogTitle id="editor-title">{editing ? t('cal.edit') : t('cal.untitled')}</DialogTitle>
      <form
        onSubmit={(event) => {
          event.preventDefault()
          onSave()
        }}
      >
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: '8px !important' }}>
          <TextField autoFocus label={t('cal.add.title')} fullWidth {...field('title')} />
          <Box sx={{ display: 'flex', gap: 2, alignItems: 'center', flexWrap: 'wrap' }}>
            <TextField label={t('cal.start')} type="date" value={draft.startDate} onChange={(event) => set({ startDate: event.target.value, endDate: draft.endDate < event.target.value ? event.target.value : draft.endDate })} slotProps={{ inputLabel: { shrink: true } }} sx={{ flex: 1, minWidth: 150 }} />
            {draft.allDay ? null : <TextField label={t('cal.time')} type="time" value={draft.startTime} onChange={(event) => set({ startTime: event.target.value })} slotProps={{ inputLabel: { shrink: true } }} sx={{ width: 130 }} />}
          </Box>
          <Box sx={{ display: 'flex', gap: 2, alignItems: 'center', flexWrap: 'wrap' }}>
            <TextField label={t('cal.end')} type="date" value={draft.endDate} onChange={(event) => set({ endDate: event.target.value })} slotProps={{ inputLabel: { shrink: true } }} sx={{ flex: 1, minWidth: 150 }} />
            {draft.allDay ? null : <TextField label={t('cal.time')} type="time" value={draft.endTime} onChange={(event) => set({ endTime: event.target.value })} slotProps={{ inputLabel: { shrink: true } }} sx={{ width: 130 }} />}
          </Box>
          <FormControlLabel control={<Switch checked={draft.allDay} onChange={(event) => set({ allDay: event.target.checked })} />} label={t('cal.allDay')} />
          <TextField select label={t('cal.repeat')} value={draft.repeat} disabled={repeatLocked} onChange={(event) => set({ repeat: REPEATS.find((choice) => choice === event.target.value) ?? 'none' })}>
            {REPEATS.map((choice) => (
              <MenuItem key={choice} value={choice}>
                {t(`cal.repeat.${choice === 'none' ? 'none' : choice}`)}
              </MenuItem>
            ))}
          </TextField>
          <Autocomplete
            multiple
            options={people.filter((person) => person.email !== myEmail)}
            getOptionLabel={(person) => person.name}
            value={people.filter((person) => draft.guests.includes(person.id))}
            onChange={(_, value) => set({ guests: value.map((person) => person.id) })}
            renderInput={(params) => <TextField {...params} label={t('cal.guests')} placeholder={t('cal.addGuests')} />}
          />
          <TextField label={t('cal.location')} fullWidth {...field('location')} />
          <TextField label={t('cal.description')} fullWidth multiline minRows={3} {...field('description')} />
          <Box sx={{ display: 'flex', gap: 2 }}>
            <TextField select label={t('cal.calendar')} value={draft.calendarId} onChange={(event) => set({ calendarId: event.target.value })} sx={{ flex: 1 }}>
              {writable.map((calendar) => (
                <MenuItem key={calendar.id} value={calendar.id}>
                  <Box component="span" sx={{ display: 'inline-block', width: 12, height: 12, borderRadius: '3px', bgcolor: calendar.color, mr: 1.5 }} />
                  {calendarLabel(calendar, t)}
                </MenuItem>
              ))}
            </TextField>
            <TextField select label={t('cal.status')} value={draft.busy} onChange={(event) => set({ busy: event.target.value === 'free' ? 'free' : 'busy' })} sx={{ width: 160 }}>
              <MenuItem value="busy">{t('cal.busy')}</MenuItem>
              <MenuItem value="free">{t('cal.free')}</MenuItem>
            </TextField>
            <TextField
              select
              label={t('cal.kind')}
              value={draft.kind}
              onChange={(event) => set({ kind: event.target.value === 'focus' ? 'focus' : event.target.value === 'travel' ? 'travel' : 'event' })}
              sx={{ width: 160 }}
            >
              <MenuItem value="event">{t('cal.kind.event')}</MenuItem>
              <MenuItem value="focus">{t('cal.kind.focus')}</MenuItem>
              <MenuItem value="travel">{t('cal.kind.travel')}</MenuItem>
            </TextField>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>{t('cal.cancel')}</Button>
          <Button type="submit" variant="contained">
            {t('cal.save')}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}
