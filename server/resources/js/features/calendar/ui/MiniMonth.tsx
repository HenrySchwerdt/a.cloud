import { IconButton } from '@/ui/Button'
import { RowButton } from '@/ui/kit'
import { cn } from '@/ui/shadcn/utils'
import { useEnv } from '../state/env'
import { addMonthsToDay, ymdOfDay } from '../engine/time'
import { monthWeekStarts } from '../state/range'
import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react'

type Props = { anchorDay: number; today: number; onPick: (day: number) => void; onMonth: (day: number) => void }

export function MiniMonth({ anchorDay, today, onPick, onMonth }: Props) {
  const { fmt, t, weekStart } = useEnv()
  const weeks = monthWeekStarts(anchorDay, weekStart)
  const month = ymdOfDay(anchorDay).month
  return (
    <div role="group" aria-label={t('cal.mini.label')} className="px-1">
      <div className="flex h-dense items-center pl-1">
        <span className="flex-1 text-sm font-medium">{fmt.monthYear(anchorDay)}</span>
        <IconButton small icon={ChevronLeftIcon} label={t('cal.previous')} onClick={() => onMonth(addMonthsToDay(anchorDay, -1))} />
        <IconButton small icon={ChevronRightIcon} label={t('cal.next')} onClick={() => onMonth(addMonthsToDay(anchorDay, 1))} />
      </div>
      <div className="mt-1 grid grid-cols-7 text-center">
        {Array.from({ length: 7 }, (_, i) => (weeks[0] ?? 0) + i).map((day) => (
          <span key={day} className="h-6 text-xs leading-6 text-subtle uppercase">
            {fmt.weekdayShort(day).slice(0, 1)}
          </span>
        ))}
        {weeks.flatMap((weekFirst) =>
          Array.from({ length: 7 }, (_, i) => weekFirst + i).map((day) => {
            const isToday = day === today
            const other = ymdOfDay(day).month !== month
            return (
              <RowButton
                key={day}
                onClick={() => onPick(day)}
                aria-label={fmt.dayLong(day)}
                aria-current={isToday ? 'date' : undefined}
                className={cn('mx-auto size-7 min-h-0 w-7 justify-center rounded-md p-0 text-xs', other && 'text-subtle', day === anchorDay && !isToday && 'bg-selected font-medium text-selected-foreground', isToday && 'bg-primary font-medium text-primary-foreground hover:bg-primary')}
              >
                {ymdOfDay(day).day}
              </RowButton>
            )
          }),
        )}
      </div>
    </div>
  )
}
