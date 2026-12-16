import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { AddMeet } from '@/features/meet/light'
import { Button, IconButton } from '@/ui/Button'
import { Checkbox } from '@/ui/Fields'
import { Icon } from '@/ui/Icon'
import { Menu } from '@/ui/Menu'
import { DateField, InlineInput, Select, TimeField, ToolbarButton } from '@/ui/kit'
import { formatTimeText, parseTimeText } from '@/ui/kit/dateText'
import { useEnv } from '../state/env'
import type { EditorDraft, RepeatChoice } from '../state/editorDraft'
import type { CalendarInfo, Person } from '../engine/model'
import { calendarLabel } from './calendarNames'
import { GuestPicker } from './GuestPicker'
import { BellIcon, BriefcaseIcon, CalendarDaysIcon, FileTextIcon, MapPinIcon, XIcon } from 'lucide-react'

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

const EVENT_COLORS = ['#d50000', '#e67c73', '#f4511e', '#f6bf26', '#33b679', '#0b8043', '#039be5', '#3f51b5', '#7986cb', '#8e24aa', '#616161']
const ALERT_PRESETS = [0, 5, 10, 15, 30, 60, 120, 1440, 2880, 10080]

function alertOptions(current: number): number[] {
  return ALERT_PRESETS.includes(current) ? ALERT_PRESETS : [...ALERT_PRESETS, current].sort((a, b) => a - b)
}

function alertLabel(minutes: number, t: ReturnType<typeof useEnv>['t']): string {
  if (minutes === 0) return t('cal.notification.atStart')
  if (minutes % 10080 === 0) return t('cal.notification.weeks', { n: String(minutes / 10080) })
  if (minutes % 1440 === 0) return t('cal.notification.days', { n: String(minutes / 1440) })
  if (minutes % 60 === 0) return t('cal.notification.hours', { n: String(minutes / 60) })
  return t('cal.notification.minutes', { n: String(minutes) })
}

const REPEATS: readonly RepeatChoice[] = ['none', 'daily', 'weekdays', 'weekly', 'biweekly', 'monthly', 'yearly']

export function EventEditor({ draft, calendars, editing, repeatLocked, onChange, onSave, onClose }: Props) {
  const { t, locale, displayZone } = useEnv()
  const set = (patch: Partial<EditorDraft>) => onChange({ ...draft, ...patch })
  const writable = calendars.filter((calendar) => calendar.rights.mayWriteAll)
  const calendar = writable.find((item) => item.id === draft.calendarId)
  const start = t('cal.start')
  const end = t('cal.end')
  const label = t('cal.editor.title')
  const row = { display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1.5 }
  return (
    <Box
      component="form"
      aria-label={editing ? t('cal.edit') : t('cal.details')}
      data-full-page-editor
      onSubmit={(event) => {
        event.preventDefault()
        onSave()
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && !event.defaultPrevented && event.target instanceof Node && event.currentTarget.contains(event.target)) onClose()
      }}
      sx={{ flex: 1, overflow: 'auto', bgcolor: 'background.default', pb: 4 }}
    >
      <Box sx={{ position: 'sticky', top: 0, zIndex: 1, bgcolor: 'background.default', display: 'flex', alignItems: 'center', gap: { xs: 0.5, sm: 2 }, px: { xs: 1, sm: 3 }, py: 2 }}>
        <IconButton icon={XIcon} label={t('cal.close')} onClick={onClose} />
        <Box sx={{ flex: 1, minWidth: 0, maxWidth: 680 }}>
          <InlineInput autoFocus label={label} placeholder={label} variant="title" height={48} width="100%" value={draft.title} onChange={(event) => set({ title: event.target.value })} />
        </Box>
        <Button type="submit" variant="filled">{t('cal.save')}</Button>
      </Box>
      <Box sx={{ pl: { xs: 2, sm: 10 }, pr: 2, mb: 3 }}>
        <Box sx={{ ...row, mt: 1 }}>
          <Box sx={{ width: 150 }}>
            <DateField compact locale={locale} label={start} openLabel={start} value={draft.startDate} onChange={(date) => date && set({ startDate: date, endDate: draft.endDate < date ? date : draft.endDate })} />
          </Box>
          {!draft.allDay && <Box sx={{ width: 96 }}><TimeField compact label={start + ' · ' + t('cal.time')} openLabel={start} value={parseTimeText(draft.startTime)} onChange={(minutes) => set({ startTime: formatTimeText(minutes) })} /></Box>}
          <Typography>{t('cal.until')}</Typography>
          {!draft.allDay && <Box sx={{ width: 96 }}><TimeField compact label={end + ' · ' + t('cal.time')} openLabel={end} value={parseTimeText(draft.endTime)} onChange={(minutes) => set({ endTime: formatTimeText(minutes) })} /></Box>}
          <Box sx={{ width: 150 }}>
            <DateField compact locale={locale} label={end} openLabel={end} min={draft.startDate} value={draft.endDate} onChange={(date) => date && date >= draft.startDate && set({ endDate: date })} />
          </Box>
          {!draft.allDay && <Typography color="text.secondary">{displayZone}</Typography>}
        </Box>
        <Box sx={{ ...row, mt: 1 }}>
          <Checkbox checked={draft.allDay} onChange={(event) => set({ allDay: event.target.checked })} label={t('cal.allDay')} />
          {!repeatLocked && <Select field label={t('cal.repeat')} value={draft.repeat} options={REPEATS.map((value) => ({ value, label: t(`cal.repeat.${value}`) }))} onChange={(repeat) => set({ repeat, recurrenceRule: undefined })} />}
        </Box>
      </Box>
      <Box sx={{ display: 'flex', gap: 3, flexWrap: 'wrap', px: { xs: 1, sm: 3 } }}>
        <Box component="section" sx={{ flex: '1 1 540px', minWidth: 0, maxWidth: 780, bgcolor: 'background.paper', borderRadius: 2, p: { xs: 2, sm: 3 }, display: 'grid', gridTemplateColumns: '24px minmax(0, 1fr)', alignItems: 'center', gap: 2, color: 'text.secondary' }}>
          <Typography component="h2" variant="subtitle2" sx={{ gridColumn: 2, color: 'primary.main', borderBottom: '1px solid', borderColor: 'divider', pb: 1.5 }}>{t('cal.details')}</Typography>
          <Icon icon={MapPinIcon} size={20} />
          <InlineInput variant="filled" height={44} label={t('cal.location')} placeholder={t('cal.location.add')} value={draft.location} onChange={(event) => set({ location: event.target.value })} />
          <span />
          <Box><AddMeet title={draft.title} location={draft.location} onLocation={(location) => set({ location })} /></Box>
          <Box component="span" sx={{ display: 'inline-flex', flex: 'none', alignSelf: 'start', mt: 1.25 }}><Icon icon={BellIcon} size={20} /></Box>
          <Box sx={{ display: 'grid', gap: 1 }}>
            {draft.alerts.map((minutes, index) => (
              <Box key={index} sx={row}>
                <Select field label={t('cal.notification')} value={String(minutes)} options={alertOptions(minutes).map((value) => ({ value: String(value), label: alertLabel(value, t) }))} onChange={(next) => set({ alerts: draft.alerts.map((current, at) => (at === index ? Number(next) : current)) })} />
                <IconButton small icon={XIcon} label={t('cal.notification.remove')} onClick={() => set({ alerts: draft.alerts.filter((_, at) => at !== index) })} />
              </Box>
            ))}
            <Box sx={{ justifySelf: 'start' }}>
              <Button variant="text" compact onClick={() => set({ alerts: [...draft.alerts, 10] })}>{t('cal.notification.add')}</Button>
            </Box>
          </Box>
          <Icon icon={CalendarDaysIcon} size={20} />
          <Box sx={row}>
            {editing ? <Typography>{calendar && calendarLabel(calendar, t)}</Typography> :
              <Select field label={t('cal.calendar')} value={draft.calendarId} options={writable.map((item) => ({ value: item.id, label: calendarLabel(item, t) }))} onChange={(calendarId) => set({ calendarId })} />}
            <Menu
              trigger={<ToolbarButton label={t('cal.color')} menu icon={<Box sx={{ width: 18, height: 18, borderRadius: '50%', bgcolor: draft.color ?? calendar?.color }} />} width={64} />}
              entries={[
                { id: 'default', label: t('cal.color.default'), icon: <Box sx={{ width: 18, height: 18, borderRadius: '50%', bgcolor: calendar?.color }} />, checked: draft.color === null, onSelect: () => set({ color: null }) },
                ...EVENT_COLORS.map((color) => ({ id: color, label: color, icon: <Box sx={{ width: 18, height: 18, borderRadius: '50%', bgcolor: color }} />, checked: draft.color === color, onSelect: () => set({ color }) })),
              ]}
            />
          </Box>
          <Icon icon={BriefcaseIcon} size={20} />
          <Box sx={row}>
            <Select field label={t('cal.status')} value={draft.busy} options={[{ value: 'busy', label: t('cal.busy') }, { value: 'free', label: t('cal.free') }]} onChange={(busy) => set({ busy })} />
            <Select field label={t('cal.visibility')} value={draft.privacy} options={[{ value: 'public', label: t('cal.visibility.public') }, { value: 'private', label: t('cal.visibility.private') }, { value: 'secret', label: t('cal.visibility.secret') }]} onChange={(privacy) => set({ privacy })} />
          </Box>
          <Box component="span" sx={{ display: 'inline-flex', flex: 'none', alignSelf: 'start', mt: 1 }}><Icon icon={FileTextIcon} size={20} /></Box>
          <InlineInput variant="filled" multiline height={176} label={t('cal.description')} placeholder={t('cal.description.add')} value={draft.description} onChange={(event) => set({ description: event.target.value })} />
        </Box>
        <GuestPicker chosen={draft.guests} onChange={(next) => set({ guests: next })} />
      </Box>
    </Box>
  )
}
