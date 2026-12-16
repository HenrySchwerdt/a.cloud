import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import IconButton from '@mui/material/IconButton'
import MenuItem from '@mui/material/MenuItem'
import Popover from '@mui/material/Popover'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import { calendarLabel } from './calendarNames'
import { useEnv } from '../state/env'
import type { CalendarInfo, RecurrenceRule } from '../engine/model'
import type { QuickParse } from '../nlp/parse'
import { minutesToLabel } from './describe'
import { CalendarIcon } from './CalendarIcon'
import type { ViewState } from '../state/viewState'

type Props = {
  quick: NonNullable<ViewState['quick']>
  calendars: readonly CalendarInfo[]
  parsed: QuickParse | null
  summary: { start: number; end: number; allDay: boolean }
  onTitle: (title: string) => void
  onCalendar: (id: string) => void
  onSave: () => void
  onMore: () => void
  onClose: () => void
}

function ruleText(rule: RecurrenceRule, t: ReturnType<typeof useEnv>['t']): string {
  if (rule.frequency === 'weekly' && rule.byDay?.length === 5) return t('cal.repeat.weekdays')
  if (rule.frequency === 'weekly' && rule.interval === 2) return t('cal.repeat.biweekly')
  const key = rule.frequency === 'daily' ? 'cal.repeat.daily' : rule.frequency === 'weekly' ? 'cal.repeat.weekly' : rule.frequency === 'monthly' ? 'cal.repeat.monthly' : 'cal.repeat.yearly'
  return t(key)
}

export function QuickCreate({ quick, calendars, parsed, summary, onTitle, onCalendar, onSave, onMore, onClose }: Props) {
  const { t, fmt } = useEnv()
  const writable = calendars.filter((calendar) => calendar.rights.mayWriteAll)
  const when = minutesToLabel(summary, fmt)
  return (
    <Popover
      open
      onClose={onClose}
      anchorReference="anchorPosition"
      anchorPosition={{ top: quick.y, left: quick.x }}
      transformOrigin={{ vertical: 'top', horizontal: quick.side === 'left' ? 'right' : 'left' }}
      marginThreshold={8}
      slotProps={{ paper: { sx: { width: 448, maxWidth: 'calc(100vw - 16px)', borderRadius: 3, p: 2, pt: 1 } } }}
    >
      <Box sx={{ display: 'flex', justifyContent: 'flex-end', mx: -0.5 }}>
        <IconButton size="small" onClick={onClose} aria-label={t('cal.close')}>
          <CalendarIcon name="close" size={20} />
        </IconButton>
      </Box>
      <form
        onSubmit={(event) => {
          event.preventDefault()
          onSave()
        }}
      >
        <TextField
          autoFocus
          fullWidth
          variant="standard"
          value={quick.title}
          onChange={(event) => onTitle(event.target.value)}
          placeholder={t('cal.add.title')}
          slotProps={{ htmlInput: { 'aria-label': t('cal.add.title'), style: { fontSize: 22 } } }}
          helperText={quick.title ? ' ' : t('cal.quick.hint')}
        />
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, mt: 2 }}>
          <Box sx={{ display: 'flex', gap: 2, alignItems: 'center' }}>
            <CalendarIcon name="schedule" size={20} sx={{ color: 'text.secondary' }} />
            <Typography variant="body1">{when}</Typography>
          </Box>
          {parsed?.recurrence ? (
            <Box sx={{ display: 'flex', gap: 2, alignItems: 'center' }}>
              <CalendarIcon name="repeat" size={20} sx={{ color: 'text.secondary' }} />
              <Typography variant="body1">{ruleText(parsed.recurrence, t)}</Typography>
            </Box>
          ) : null}
          {parsed?.location ? (
            <Box sx={{ display: 'flex', gap: 2, alignItems: 'center' }}>
              <CalendarIcon name="location_on" size={20} sx={{ color: 'text.secondary' }} />
              <Typography variant="body1">{parsed.location}</Typography>
            </Box>
          ) : null}
          {parsed && parsed.participants.length > 0 ? (
            <Box sx={{ display: 'flex', gap: 2, alignItems: 'center' }}>
              <CalendarIcon name="group" size={20} sx={{ color: 'text.secondary' }} />
              <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap' }}>
                {parsed.participants.map((name) => (
                  <Chip key={name} size="small" label={name} />
                ))}
              </Box>
            </Box>
          ) : null}
          <Box sx={{ display: 'flex', gap: 2, alignItems: 'center' }}>
            <CalendarIcon name="calendar_month" size={20} sx={{ color: 'text.secondary' }} />
            <TextField select size="small" variant="standard" value={quick.calendarId} onChange={(event) => onCalendar(event.target.value)} slotProps={{ htmlInput: { 'aria-label': t('cal.calendar') } }} sx={{ minWidth: 200 }}>
              {writable.map((calendar) => (
                <MenuItem key={calendar.id} value={calendar.id}>
                  <Box component="span" sx={{ display: 'inline-block', width: 12, height: 12, borderRadius: '3px', bgcolor: calendar.color, mr: 1.5 }} />
                  {calendarLabel(calendar, t)}
                </MenuItem>
              ))}
            </TextField>
          </Box>
        </Box>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 2 }}>
          <Button onClick={onMore}>{t('cal.moreOptions')}</Button>
          <Button type="submit" variant="contained">
            {t('cal.save')}
          </Button>
        </Box>
      </form>
    </Popover>
  )
}
