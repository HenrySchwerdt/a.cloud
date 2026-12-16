import { Button, IconButton } from '@/ui/Button'
import { Checkbox } from '@/ui/Fields'
import { Menu } from '@/ui/Menu'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useReducer } from 'react'
import { useEnv } from '../state/env'
import type { CalendarInfo } from '../engine/model'
import { calendarLabel, calendarNameKey } from './calendarNames'
import { CalendarShareDialog } from './CalendarShareDialog'
import { CalendarManager, type ManageTarget } from './CalendarManager'
import { MiniMonth } from './MiniMonth'
import { ChevronDownIcon, ChevronUpIcon, EllipsisVerticalIcon, PlusIcon, UserPlusIcon, UsersIcon } from 'lucide-react'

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

type Manage = { target: ManageTarget | null; collapsed: readonly string[]; sharing: CalendarInfo | null }
const mergeManage = (state: Manage, change: Partial<Manage>): Manage => ({ ...state, ...change })

export function Sidebar(props: Props) {
  const { t, locale } = useEnv()
  const [manage, patchManage] = useReducer(mergeManage, { target: null, collapsed: [], sharing: null })
  const mine = props.calendars.filter((calendar) => calendar.kind === 'personal' || calendar.kind === 'team')
  const others = props.calendars.filter((calendar) => !mine.includes(calendar))
  const label = (calendar: CalendarInfo) => {
    const key = calendarNameKey(calendar.id)
    return key && locale === 'en' ? t(key) : calendarLabel(calendar, t)
  }
  const list = (title: string, items: readonly CalendarInfo[]) => {
    if (items.length === 0 && items !== mine) return null
    const closed = manage.collapsed.includes(title)
    return (
    <Box component="section" aria-label={title} sx={{ mt: 2 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', px: 1, mb: 0.5 }}>
        <Typography component="h2" sx={{ fontSize: 14, fontWeight: 500, flex: 1 }}>{title}</Typography>
        {items === mine ? (
          <IconButton small icon={PlusIcon} label={t('cal.manage.create')} onClick={() => patchManage({ target: { kind: 'create' } })} />
        ) : null}
        <IconButton small icon={closed ? ChevronDownIcon : ChevronUpIcon} label={title} aria-expanded={!closed} onClick={() => patchManage({ collapsed: closed ? manage.collapsed.filter((entry) => entry !== title) : [...manage.collapsed, title] })} />
      </Box>
      {closed ? null : items.map((calendar) => (
        <Box key={calendar.id} sx={{ display: 'flex', alignItems: 'center', '&:hover .calendar-more, &:focus-within .calendar-more': { opacity: 1 } }}>
        <Box sx={{ flex: 1, minWidth: 0, '& .MuiCheckbox-root': { color: calendar.color }, '& .MuiCheckbox-root.Mui-checked': { color: calendar.color } }}>
          <Checkbox checked={calendar.isVisible} onChange={(event) => props.onToggle(calendar.id, event.target.checked)} label={label(calendar)} />
        </Box>
        {calendar.rights.mayAdmin && (
          <Box className="calendar-more" sx={{ opacity: 0, '&:focus-within': { opacity: 1 } }}>
            <Menu trigger={<IconButton small tip={false} icon={EllipsisVerticalIcon} label={t('cal.manage.more', { name: calendar.name })} />}
              entries={[
                { id: 'share', label: t('cal.share'), icon: UserPlusIcon, onSelect: () => patchManage({ sharing: calendar }) },
                { id: 'edit', label: t('cal.manage.edit'), onSelect: () => patchManage({ target: { kind: 'edit', calendar } }) },
                { id: 'delete', label: t('cal.delete'), onSelect: () => patchManage({ target: { kind: 'delete', calendar } }) },
              ]} />
          </Box>
        )}
        </Box>
      ))}
    </Box>
    )
  }
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', pt: 0.5, overflowY: 'auto', height: '100%' }}>
      <Box sx={{ mb: 2, alignSelf: 'flex-start' }}>
        <Button variant="raised" icon={PlusIcon} onClick={props.onCreate}>{t('cal.create')}</Button>
      </Box>
      <MiniMonth anchorDay={props.anchorDay} today={props.today} rangeFrom={props.rangeFrom} rangeTo={props.rangeTo} counts={props.counts} onPick={props.onPick} onMonth={props.onMonth} />
      {props.canFindTime ? (
      <Box sx={{ mt: 2, '& .MuiButton-root': { justifyContent: 'flex-start', height: 36, borderRadius: 2, color: 'text.secondary', bgcolor: props.findTimeOpen ? undefined : 'surfaceContainer' } }}>
        <Button variant={props.findTimeOpen ? 'tonal' : 'text'} icon={UsersIcon} block onClick={props.onFindTime} aria-pressed={props.findTimeOpen}>{t('cal.searchPeople')}</Button>
      </Box>
      ) : null}
      {list(t('cal.myCalendars'), mine)}
      {list(t('cal.otherCalendars'), others)}
      {manage.sharing ? <CalendarShareDialog calendar={manage.sharing} onClose={() => patchManage({ sharing: null })} /> : null}
      {manage.target ? <CalendarManager target={manage.target} onClose={() => patchManage({ target: null })} /> : null}
    </Box>
  )
}
