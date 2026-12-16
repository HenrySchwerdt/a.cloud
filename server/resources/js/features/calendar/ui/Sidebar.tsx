import { useReducer } from 'react'
import { Button } from '@/ui/Button'
import { Dot } from '@/ui/kit/Dot'
import { SideList, type SideEntry } from '@/ui/SideList'
import { useEnv } from '../state/env'
import type { CalendarInfo } from '../engine/model'
import { calendarLabel, calendarNameKey } from './calendarNames'
import { CalendarShareDialog } from './CalendarShareDialog'
import { CalendarManager, type ManageTarget } from './CalendarManager'
import { MiniMonth } from './MiniMonth'
import { signalFor } from './palette'
import { PencilIcon, Trash2Icon, UserPlusIcon, UsersIcon } from 'lucide-react'

type Props = {
  calendars: readonly CalendarInfo[]
  anchorDay: number
  today: number
  findTimeOpen: boolean
  canFindTime: boolean
  onFindTime: () => void
  onPick: (day: number) => void
  onMonth: (day: number) => void
  onToggle: (id: string, visible: boolean) => void
}

type Manage = { target: ManageTarget | null; sharing: CalendarInfo | null }
const mergeManage = (state: Manage, change: Partial<Manage>): Manage => ({ ...state, ...change })

export function Sidebar(props: Props) {
  const { t, locale } = useEnv()
  const [manage, patchManage] = useReducer(mergeManage, { target: null, sharing: null })
  const mine = props.calendars.filter((calendar) => calendar.kind === 'personal' || calendar.kind === 'team')
  const others = props.calendars.filter((calendar) => !mine.includes(calendar))
  const label = (calendar: CalendarInfo) => {
    const key = calendarNameKey(calendar.id)
    return key && locale === 'en' ? t(key) : calendarLabel(calendar, t)
  }
  const entries = (items: readonly CalendarInfo[]): SideEntry[] =>
    items.map((calendar) => ({
      id: calendar.id,
      label: label(calendar),
      icon: <Dot signal={signalFor(calendar.color)} />,
      check: { checked: calendar.isVisible, onChange: (visible) => props.onToggle(calendar.id, visible) },
      menuLabel: t('cal.manage.more', { name: calendar.name }),
      menu: calendar.rights.mayAdmin
        ? [
            { id: 'share', label: t('cal.share'), icon: UserPlusIcon, onSelect: () => patchManage({ sharing: calendar }) },
            { id: 'edit', label: t('cal.manage.edit'), icon: PencilIcon, onSelect: () => patchManage({ target: { kind: 'edit', calendar } }) },
            { id: 'delete', label: t('cal.delete'), icon: Trash2Icon, danger: true, onSelect: () => patchManage({ target: { kind: 'delete', calendar } }) },
          ]
        : undefined,
    }))
  return (
    <div className="flex flex-col gap-1">
      <MiniMonth anchorDay={props.anchorDay} today={props.today} onPick={props.onPick} onMonth={props.onMonth} />
      {props.canFindTime ? (
        <Button variant={props.findTimeOpen ? 'tonal' : 'text'} icon={UsersIcon} block align="start" aria-pressed={props.findTimeOpen} onClick={props.onFindTime}>
          {t('cal.searchPeople')}
        </Button>
      ) : null}
      <SideList title={t('cal.myCalendars')} items={entries(mine)} add={{ label: t('cal.manage.create'), onClick: () => patchManage({ target: { kind: 'create' } }) }} collapsible />
      {others.length > 0 ? <SideList title={t('cal.otherCalendars')} items={entries(others)} collapsible /> : null}
      {manage.sharing ? <CalendarShareDialog calendar={manage.sharing} onClose={() => patchManage({ sharing: null })} /> : null}
      {manage.target ? <CalendarManager target={manage.target} onClose={() => patchManage({ target: null })} /> : null}
    </div>
  )
}
