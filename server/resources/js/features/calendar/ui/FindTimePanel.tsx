import Autocomplete from '@mui/material/Autocomplete'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import FormControlLabel from '@mui/material/FormControlLabel'
import IconButton from '@mui/material/IconButton'
import List from '@mui/material/List'
import ListItemButton from '@mui/material/ListItemButton'
import MenuItem from '@mui/material/MenuItem'
import Switch from '@mui/material/Switch'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import { useEnv } from '../state/env'
import type { Suggestion } from '../engine/availability'
import type { Person } from '../engine/model'
import { dayNumberOf, MS_DAY, zoneTable } from '../engine/time'
import { CalendarIcon } from './CalendarIcon'
import { PERSON_HUES } from './palette'

type Props = {
  directory: readonly Person[]
  selected: readonly string[]
  duration: number
  relax: boolean
  suggestions: readonly Suggestion[]
  picked: number | null
  onPeople: (ids: string[]) => void
  onDuration: (minutes: number) => void
  onRelax: (value: boolean) => void
  onPick: (index: number) => void
  onCreate: () => void
  onClose: () => void
}

const DURATIONS = [15, 30, 45, 60, 90, 120]

export function laneColor(person: Person): string {
  return PERSON_HUES[person.hue % PERSON_HUES.length] ?? '#1a73e8'
}

export function FindTimePanel(props: Props) {
  const { t, fmt, displayZone, now, myEmail } = useEnv()
  const byId = new Map(props.directory.map((person) => [person.id, person]))
  const organizerDay = (ms: number) => dayNumberOf(zoneTable(displayZone).instantToLocal(ms))
  const chosen = ['me', ...props.selected].map((id) => byId.get(id)).filter((person): person is Person => person !== undefined)
  return (
    <Box component="aside" aria-label={t('cal.ft.title')} sx={{ width: { xs: '100%', md: 360 }, flex: 'none', display: 'flex', flexDirection: 'column', bgcolor: 'background.paper', borderRadius: 4, overflow: 'hidden', ml: { md: 2 } }}>
      <Box sx={{ display: 'flex', alignItems: 'center', pl: 2.5, pr: 1, pt: 1.5 }}>
        <Typography variant="h6" component="h2" sx={{ flex: 1 }}>
          {t('cal.ft.title')}
        </Typography>
        <IconButton onClick={props.onClose} aria-label={t('cal.close')}>
          <CalendarIcon name="close" />
        </IconButton>
      </Box>
      <Box sx={{ px: 2.5, pb: 1.5, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        <Autocomplete
          multiple
          size="small"
          options={props.directory.filter((person) => person.email !== myEmail)}
          getOptionLabel={(person) => person.name}
          value={props.selected.map((id) => byId.get(id)).filter((person): person is Person => person !== undefined)}
          onChange={(_, value) => props.onPeople(value.map((person) => person.id))}
          renderValue={(value, getItemProps) =>
            value.map((person, index) => {
              const { key, ...rest } = getItemProps({ index })
              return <Chip key={key} size="small" label={person.name} {...rest} avatar={<Box sx={{ bgcolor: laneColor(person), borderRadius: '50%' }} />} />
            })
          }
          renderInput={(params) => <TextField {...params} label={t('cal.ft.people')} />}
        />
        <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center' }}>
          <TextField select size="small" label={t('cal.ft.duration')} value={props.duration} onChange={(event) => props.onDuration(Number(event.target.value))} sx={{ width: 140 }}>
            {DURATIONS.map((minutes) => (
              <MenuItem key={minutes} value={minutes}>
                {minutes >= 60 && minutes % 60 === 0 ? t('cal.ft.hours', { n: minutes / 60 }) : t('cal.ft.min', { n: minutes })}
              </MenuItem>
            ))}
          </TextField>
          <FormControlLabel sx={{ ml: 0 }} control={<Switch size="small" checked={props.relax} onChange={(event) => props.onRelax(event.target.checked)} />} label={<Typography variant="body2">{t('cal.ft.relax')}</Typography>} />
        </Box>
        <Box>
          {chosen.map((person) => (
            <Box key={person.id} sx={{ display: 'flex', alignItems: 'center', gap: 1, py: 0.25 }}>
              <Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: laneColor(person), flex: 'none' }} />
              <Typography variant="body2" sx={{ flex: 1 }} noWrap>
                {person.id === 'me' ? t('cal.ft.you') : person.name}
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                {fmt.timeIn(now, person.timeZone)} {fmt.zoneName(person.timeZone, now)}
              </Typography>
            </Box>
          ))}
          <Typography variant="caption" color="text.secondary">
            {t('cal.ft.lanes')}
          </Typography>
        </Box>
      </Box>
      <Typography variant="subtitle2" sx={{ px: 2.5, pt: 0.5 }}>
        {t('cal.ft.suggestions')}
      </Typography>
      <List sx={{ flex: 1, overflowY: 'auto', px: 1, py: 0.5 }}>
        {props.suggestions.length === 0 ? (
          <Typography variant="body2" color="text.secondary" sx={{ px: 1.5, py: 1 }}>
            {t('cal.ft.none')}
          </Typography>
        ) : null}
        {props.suggestions.map((suggestion, index) => {
          const day = organizerDay(suggestion.startMs)
          return (
            <ListItemButton key={suggestion.startMs} selected={props.picked === index} onClick={() => props.onPick(index)} sx={{ borderRadius: 3, flexDirection: 'column', alignItems: 'stretch', gap: 0.5 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Typography variant="subtitle2" sx={{ flex: 1 }}>
                  {fmt.dayMedium(day)} · {fmt.time(suggestion.startMs)} – {fmt.time(suggestion.endMs)}
                </Typography>
                {suggestion.everyoneFree ? <Chip size="small" color="success" variant="outlined" label={t('cal.ft.everyone')} /> : null}
              </Box>
              <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap' }}>
                {suggestion.reports.map((report) => {
                  const person = byId.get(report.personId)
                  if (!person) return null
                  const dayShift = report.localDay - organizerDay(suggestion.startMs)
                  const minuteMs = Date.UTC(2024, 0, 1, 0, Math.round(report.localMinute))
                  const text = `${person.id === 'me' ? t('cal.ft.you') : person.name.split(' ')[0]} ${fmt.timeIn(minuteMs, 'UTC')}${dayShift !== 0 ? (dayShift > 0 ? ' +1' : ' −1') : ''}`
                  const status = report.status
                  return (
                    <Chip
                      key={report.personId}
                      size="small"
                      label={text}
                      title={`${t('cal.ft.timeIn', { time: fmt.timeIn(suggestion.startMs, person.timeZone), zone: fmt.zoneName(person.timeZone, suggestion.startMs) })}${status === 'outside' ? `, ${t('cal.ft.outside')}` : status === 'tentative' ? `, ${t('cal.ft.tentative')}` : ''}`}
                      color={status === 'free' ? 'default' : 'warning'}
                      variant={status === 'free' ? 'outlined' : 'filled'}
                    />
                  )
                })}
              </Box>
            </ListItemButton>
          )
        })}
      </List>
      <Box sx={{ p: 2, borderTop: 1, borderColor: 'divider' }}>
        <Button fullWidth variant="contained" disabled={props.picked === null} onClick={props.onCreate}>
          {t('cal.ft.create')}
        </Button>
      </Box>
    </Box>
  )
}

export const FIND_WINDOW_MS = 14 * MS_DAY
