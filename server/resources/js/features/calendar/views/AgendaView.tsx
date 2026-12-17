import { IconButton } from '@/ui/Button'
import { RowButton } from '@/ui/kit'
import { Dot } from '@/ui/kit/Dot'
import { cn } from '@/ui/shadcn/utils'
import { useEnv } from '../state/env'
import { compareOccurrences, type Occurrence } from '../engine/occurrence'
import { DEFAULT_COLOR, signalFor } from '../ui/palette'
import type { ParticipationStatus } from '../engine/model'
import { CheckIcon, XIcon } from 'lucide-react'

type Props = {
  fromDay: number
  toDay: number
  today: number
  occurrences: readonly Occurrence[]
  colors: ReadonlyMap<string, string>
  onOpen: (id: string, at: { x: number; y: number }) => void
  emptyText: string
  onRsvp?: (occurrence: Occurrence, status: ParticipationStatus) => void
}

export function AgendaView({ fromDay, toDay, today, occurrences, colors, onOpen, emptyText, onRsvp }: Props) {
  const { fmt, t } = useEnv()
  const days = Array.from({ length: toDay - fromDay }, (_, index) => fromDay + index)
  const groups = days.map((day) => ({ day, items: occurrences.filter((o) => o.startDay <= day && o.endDay > day).sort(compareOccurrences) })).filter((group) => group.items.length > 0)
  if (groups.length === 0) return <p className="p-6 text-sm text-muted-foreground">{emptyText}</p>
  return (
    <ul className="scroll-thin h-full overflow-y-auto" aria-label={t('cal.view.agenda')}>
      {groups.map(({ day, items }) => (
        <li key={day} className="flex gap-4 border-b border-border px-4 py-2 md:px-6">
          <div className={cn('flex w-12 flex-none flex-col md:w-36 md:flex-row md:items-center md:gap-3', day === today ? 'text-primary' : 'text-foreground')}>
            <span className="text-lg font-semibold">{fmt.dayNumber(day)}</span>
            <span className="text-xs font-medium tracking-wide uppercase">{fmt.weekdayShort(day)}</span>
          </div>
          <div className="min-w-0 flex-1">
            {items.map((o) => (
              <div key={`${o.id}@${day}`} className="flex items-center">
                <RowButton
                  className="min-h-row min-w-0 flex-1 flex-wrap gap-x-3 gap-y-0 px-2 py-1 max-md:items-start"
                  onClick={(event) => {
                    const rect = event.currentTarget.getBoundingClientRect()
                    onOpen(o.id, { x: rect.left, y: rect.bottom })
                  }}
                >
                  <Dot signal={signalFor(o.color ?? colors.get(o.calendarId) ?? DEFAULT_COLOR)} />
                  <span className="flex-none text-sm text-muted-foreground max-md:order-2 max-md:w-full max-md:pl-5 md:w-36">{o.allDay ? t('cal.allDay') : `${fmt.time(o.startMs)} – ${fmt.time(o.endMs)}`}</span>
                  <span className={cn('min-w-0 flex-1 truncate font-medium max-md:order-1 max-md:basis-0', o.myStatus === 'declined' && 'line-through')}>{o.title || t('cal.noTitle')}</span>
                  {o.location ? <span className="hidden max-w-56 truncate text-sm text-muted-foreground md:block">{o.location}</span> : null}
                </RowButton>
                {onRsvp && o.myStatus === 'needs-action' ? (
                  <div className="flex flex-none">
                    <IconButton small icon={CheckIcon} label={`${t('cal.rsvp.yes')}: ${o.title}`} onClick={() => onRsvp(o, 'accepted')} />
                    <IconButton small icon={XIcon} label={`${t('cal.rsvp.no')}: ${o.title}`} onClick={() => onRsvp(o, 'declined')} />
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        </li>
      ))}
    </ul>
  )
}
