import { useState } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { Button, IconButton } from '@/ui/Button'
import { InlineInput, Select, Surface } from '@/ui/kit'
import { calendarLabel } from './calendarNames'
import { useEnv } from '../state/env'
import type { CalendarInfo, RecurrenceRule } from '../engine/model'
import type { QuickParse } from '../nlp/parse'
import { minutesToLabel } from './describe'
import type { ViewState } from '../state/viewState'
import { Icon } from '@/ui/Icon'
import { CalendarDaysIcon, ClockIcon, MapPinIcon, RepeatIcon, UsersIcon, XIcon } from 'lucide-react'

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
  const [anchor, setAnchor] = useState<HTMLSpanElement | null>(null)
  const writable = calendars.filter((calendar) => calendar.rights.mayWriteAll)
  const when = minutesToLabel(summary, fmt)
  return (
    <>
      <Box
        component="span"
        ref={setAnchor}
        sx={{ position: 'fixed', top: quick.y, left: quick.x, width: 0, height: 0, pointerEvents: 'none' }}
      />
      <Surface open anchor={anchor} onClose={onClose} placement={quick.side === 'left' ? 'left-start' : 'right-start'} padding={0} restoreFocus={false} rounded label={t('cal.add.title')}>
        <Box sx={{ width: 448, maxWidth: 'calc(100vw - 16px)', p: 2.5 }}>
          <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: -1, mr: -1 }}>
            <IconButton icon={XIcon} label={t('cal.close')} small tip={false} onClick={onClose} />
          </Box>
          <form onSubmit={(event) => { event.preventDefault(); onSave() }}>
            <Box sx={{ pl: { xs: 0, sm: 5 }, mb: 2 }}>
              <InlineInput autoFocus variant="title" width="100%" height={44} label={t('cal.add.title')} placeholder={t('cal.add.title')} value={quick.title} onChange={(event) => onTitle(event.target.value)} />
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              <Box sx={{ display: 'flex', gap: '20px', alignItems: 'center' }}>
                <Box component="span" sx={{ display: 'inline-flex', flex: 'none', color: 'text.secondary' }}><Icon icon={ClockIcon} size={20} /></Box>
                <Typography variant="body1">{when}</Typography>
              </Box>
              {parsed?.recurrence ? (
                <Box sx={{ display: 'flex', gap: '20px', alignItems: 'center' }}>
                  <Box component="span" sx={{ display: 'inline-flex', flex: 'none', color: 'text.secondary' }}><Icon icon={RepeatIcon} size={20} /></Box>
                  <Typography variant="body1">{ruleText(parsed.recurrence, t)}</Typography>
                </Box>
              ) : null}
              {parsed?.location ? (
                <Box sx={{ display: 'flex', gap: '20px', alignItems: 'center' }}>
                  <Box component="span" sx={{ display: 'inline-flex', flex: 'none', color: 'text.secondary' }}><Icon icon={MapPinIcon} size={20} /></Box>
                  <Typography variant="body1">{parsed.location}</Typography>
                </Box>
              ) : null}
              {parsed && parsed.participants.length > 0 ? (
                <Box sx={{ display: 'flex', gap: '20px', alignItems: 'center' }}>
                  <Box component="span" sx={{ display: 'inline-flex', flex: 'none', color: 'text.secondary' }}><Icon icon={UsersIcon} size={20} /></Box>
                  <Typography variant="body1">{parsed.participants.join(', ')}</Typography>
                </Box>
              ) : null}
              <Box sx={{ display: 'flex', gap: '20px', alignItems: 'center' }}>
                <Box component="span" sx={{ display: 'inline-flex', flex: 'none', color: 'text.secondary' }}><Icon icon={CalendarDaysIcon} size={20} /></Box>
                <Select label={t('cal.calendar')} value={quick.calendarId} onChange={onCalendar} options={writable.map((calendar) => ({ value: calendar.id, label: calendarLabel(calendar, t), text: calendarLabel(calendar, t) }))} />
              </Box>
            </Box>
            <Box sx={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 1, mt: 2.5 }}>
              <Button onClick={onMore}>{t('cal.moreOptions')}</Button>
              <Button type="submit" variant="filled">{t('cal.save')}</Button>
            </Box>
          </form>
        </Box>
      </Surface>
    </>
  )
}
