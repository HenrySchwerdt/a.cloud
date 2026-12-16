import Box from '@mui/material/Box'
import { isMe } from '../engine/identity'
import Typography from '@mui/material/Typography'
import { Button, IconButton } from '@/ui/Button'
import { MultiSelectField, Pressable, Select, StatusChip } from '@/ui/kit'
import { Switch } from '@/ui/Fields'
import { useEnv } from '../state/env'
import type { Suggestion } from '../engine/availability'
import type { Person } from '../engine/model'
import { dayNumberOf, MS_DAY, zoneTable } from '../engine/time'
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
  const { t, fmt, displayZone, now, myAddresses } = useEnv()
  const byId = new Map(props.directory.map((person) => [person.id, person]))
  const organizerDay = (ms: number) => dayNumberOf(zoneTable(displayZone).instantToLocal(ms))
  const chosen = ['me', ...props.selected].map((id) => byId.get(id)).filter((person): person is Person => person !== undefined)
  return (
    <Box component="aside" aria-label={t('cal.ft.title')} sx={{ width: { xs: '100%', md: 360 }, flex: 'none', display: 'flex', flexDirection: 'column', bgcolor: 'background.paper', borderRadius: 4, overflow: 'hidden', ml: { md: 2 } }}>
      <Box sx={{ display: 'flex', alignItems: 'center', pl: 2.5, pr: 1, pt: 1.5 }}>
        <Typography variant="h6" component="h2" sx={{ flex: 1 }}>{t('cal.ft.title')}</Typography>
        <IconButton icon="close" label={t('cal.close')} onClick={props.onClose} />
      </Box>
      <Box sx={{ px: 2.5, pb: 1.5, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        <MultiSelectField label={t('cal.ft.people')} options={props.directory.filter((person) => !isMe(myAddresses, person.email)).map((person) => ({ id: person.id, label: person.name }))} value={props.selected} onChange={props.onPeople} />
        <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center', flexWrap: 'wrap' }}>
          <Select label={t('cal.ft.duration')} value={String(props.duration)} width={140}
            options={DURATIONS.map((minutes) => ({ value: String(minutes), label: minutes >= 60 && minutes % 60 === 0 ? t('cal.ft.hours', { n: minutes / 60 }) : t('cal.ft.min', { n: minutes }) }))}
            onChange={(value) => props.onDuration(Number(value))} />
          <Box sx={{ display: 'flex', alignItems: 'center' }}>
            <Switch label={t('cal.ft.relax')} checked={props.relax} onChange={props.onRelax} />
            <Typography variant="body2">{t('cal.ft.relax')}</Typography>
          </Box>
        </Box>
        <Box>
          {chosen.map((person) => (
            <Box key={person.id} sx={{ display: 'flex', alignItems: 'center', gap: 1, py: 0.25 }}>
              <Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: laneColor(person), flex: 'none' }} />
              <Typography variant="body2" sx={{ flex: 1 }} noWrap>{person.id === 'me' ? t('cal.ft.you') : person.name}</Typography>
              <Typography variant="body2" color="text.secondary">{fmt.timeIn(now, person.timeZone)} {fmt.zoneName(person.timeZone, now)}</Typography>
            </Box>
          ))}
          <Typography variant="caption" color="text.secondary">{t('cal.ft.lanes')}</Typography>
        </Box>
      </Box>
      <Typography variant="subtitle2" sx={{ px: 2.5, pt: 0.5 }}>{t('cal.ft.suggestions')}</Typography>
      <Box sx={{ flex: 1, overflowY: 'auto', px: 1, py: 0.5 }}>
        {props.suggestions.length === 0 && <Typography variant="body2" color="text.secondary" sx={{ px: 1.5, py: 1 }}>{t('cal.ft.none')}</Typography>}
        {props.suggestions.map((suggestion, index) => {
          const day = organizerDay(suggestion.startMs)
          return (
            <Pressable key={suggestion.startMs} onClick={() => props.onPick(index)} aria-pressed={props.picked === index}
              sx={{ display: 'flex', width: '100%', p: 1.5, borderRadius: 3, flexDirection: 'column', alignItems: 'stretch', gap: 0.5, bgcolor: props.picked === index ? 'secondaryContainer.main' : undefined }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Typography variant="subtitle2" sx={{ flex: 1 }}>{fmt.dayMedium(day)} · {fmt.time(suggestion.startMs)} – {fmt.time(suggestion.endMs)}</Typography>
                {suggestion.everyoneFree && <StatusChip tone="success" outlined label={t('cal.ft.everyone')} />}
              </Box>
              <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap' }}>
                {suggestion.reports.map((report) => {
                  const person = byId.get(report.personId)
                  if (!person) return null
                  const shift = report.localDay - day
                  const minuteMs = Date.UTC(2024, 0, 1, 0, Math.round(report.localMinute))
                  const label = `${person.id === 'me' ? t('cal.ft.you') : person.name.split(' ')[0]} ${fmt.timeIn(minuteMs, 'UTC')}${shift ? (shift > 0 ? ' +1' : ' −1') : ''}`
                  const title = `${t('cal.ft.timeIn', { time: fmt.timeIn(suggestion.startMs, person.timeZone), zone: fmt.zoneName(person.timeZone, suggestion.startMs) })}${report.status === 'outside' ? `, ${t('cal.ft.outside')}` : report.status === 'tentative' ? `, ${t('cal.ft.tentative')}` : ''}`
                  return <StatusChip key={report.personId} label={label} title={title} tone={report.status === 'free' ? 'neutral' : 'warning'} outlined={report.status === 'free'} />
                })}
              </Box>
            </Pressable>
          )
        })}
      </Box>
      <Box sx={{ p: 2, borderTop: 1, borderColor: 'divider' }}>
        <Button block variant="filled" disabled={props.picked === null} onClick={props.onCreate}>{t('cal.ft.create')}</Button>
      </Box>
    </Box>
  )
}

export const FIND_WINDOW_MS = 14 * MS_DAY
