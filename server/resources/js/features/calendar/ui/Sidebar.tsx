import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Checkbox from '@mui/material/Checkbox'
import FormControlLabel from '@mui/material/FormControlLabel'
import Typography from '@mui/material/Typography'
import { useReducer } from 'react'
import IconButton from '@mui/material/IconButton'
import Menu from '@mui/material/Menu'
import MenuItem from '@mui/material/MenuItem'
import { Icon } from '@/ui/Icon'
import { useEnv } from '../state/env'
import type { CalendarInfo } from '../engine/model'
import { calendarLabel, calendarNameKey } from './calendarNames'
import { CalendarIcon } from './CalendarIcon'
import { CalendarManager, type ManageTarget } from './CalendarManager'
import { MiniMonth } from './MiniMonth'

type Props = {
  calendars: readonly CalendarInfo[]
  anchorDay: number
  today: number
  rangeFrom: number
  rangeTo: number
  counts: ReadonlyMap<number, number>
  findTimeOpen: boolean
  canFindTime: boolean
  onCreate: () => void
  onFindTime: () => void
  onPick: (day: number) => void
  onMonth: (day: number) => void
  onToggle: (id: string, visible: boolean) => void
}

type Manage = { target: ManageTarget | null; menu: { calendar: CalendarInfo; anchor: HTMLElement } | null }
const mergeManage = (state: Manage, change: Partial<Manage>): Manage => ({ ...state, ...change })

export function Sidebar(props: Props) {
  const { t, locale } = useEnv()
  const [manage, patchManage] = useReducer(mergeManage, { target: null, menu: null })
  const mine = props.calendars.filter((calendar) => calendar.kind === 'personal' || calendar.kind === 'team')
  const others = props.calendars.filter((calendar) => !mine.includes(calendar))
  const label = (calendar: CalendarInfo) => {
    const key = calendarNameKey(calendar.id)
    return key && locale === 'en' ? t(key) : calendarLabel(calendar, t)
  }
  const list = (title: string, items: readonly CalendarInfo[]) => items.length === 0 && items !== mine ? null : (
    <Box component="section" aria-label={title} sx={{ mt: 2 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', px: 1, mb: 0.5 }}>
        <Typography sx={{ fontSize: 14, fontWeight: 500, flex: 1 }}>{title}</Typography>
        {items === mine ? (
          <IconButton size="small" aria-label={t('cal.manage.create')} onClick={() => patchManage({ target: { kind: 'create' } })}>
            <CalendarIcon name="add" size={18} />
          </IconButton>
        ) : null}
      </Box>
      {items.map((calendar) => (
        <Box key={calendar.id} sx={{ display: 'flex', alignItems: 'center', '&:hover .calendar-more, &:focus-within .calendar-more': { opacity: 1 } }}>
        <FormControlLabel
          sx={{ display: 'flex', mx: 0, flex: 1, minWidth: 0, '& .MuiFormControlLabel-label': { fontSize: 14, flex: 1, minWidth: 0 } }}
          control={
            <Checkbox
              size="small"
              checked={calendar.isVisible}
              onChange={(event) => props.onToggle(calendar.id, event.target.checked)}
              sx={{ color: calendar.color, '&.Mui-checked': { color: calendar.color } }}
            />
          }
          label={label(calendar)}
        />
          {calendar.rights.mayAdmin ? (
            <IconButton className="calendar-more" size="small" aria-label={t('cal.manage.more', { name: calendar.name })} onClick={(event) => patchManage({ menu: { calendar, anchor: event.currentTarget } })} sx={{ opacity: 0 }}>
              <Icon name="more_vert" size={18} />
            </IconButton>
          ) : null}
        </Box>
      ))}
    </Box>
  )
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', p: 1.5, pt: 1, overflowY: 'auto', height: '100%' }}>
      <Button
        variant="contained"
        color="inherit"
        onClick={props.onCreate}
        startIcon={<CalendarIcon name="add" size={24} sx={{ color: 'primary.main' }} />}
        sx={{ alignSelf: 'flex-start', height: 56, borderRadius: 4, px: 3, mb: 2, bgcolor: 'background.paper', color: 'text.primary', boxShadow: 3, fontSize: 14, fontWeight: 500 }}
      >
        {t('cal.create')}
      </Button>
      <MiniMonth anchorDay={props.anchorDay} today={props.today} rangeFrom={props.rangeFrom} rangeTo={props.rangeTo} counts={props.counts} onPick={props.onPick} onMonth={props.onMonth} />
      {props.canFindTime ? (
      <Button
        variant={props.findTimeOpen ? 'contained' : 'outlined'}
        onClick={props.onFindTime}
        startIcon={<CalendarIcon name="person_add" size={18} />}
        sx={{ mt: 2, alignSelf: 'stretch', borderRadius: 25, justifyContent: 'flex-start', px: 2 }}
        aria-pressed={props.findTimeOpen}
      >
        {t('cal.findTime')}
      </Button>
      ) : null}
      {list(t('cal.myCalendars'), mine)}
      {list(t('cal.otherCalendars'), others)}
      <Menu open={manage.menu !== null} anchorEl={manage.menu?.anchor} onClose={() => patchManage({ menu: null })}>
        <MenuItem onClick={() => patchManage({ menu: null, target: manage.menu ? { kind: 'edit', calendar: manage.menu.calendar } : null })}>{t('cal.manage.edit')}</MenuItem>
        <MenuItem onClick={() => patchManage({ menu: null, target: manage.menu ? { kind: 'delete', calendar: manage.menu.calendar } : null })}>{t('cal.delete')}</MenuItem>
      </Menu>
      {manage.target ? <CalendarManager target={manage.target} onClose={() => patchManage({ target: null })} /> : null}
    </Box>
  )
}
