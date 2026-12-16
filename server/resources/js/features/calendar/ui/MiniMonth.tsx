import Box from '@mui/material/Box'
import { Pressable } from '@/ui/kit'
import { IconButton } from '@/ui/Button'
import Typography from '@mui/material/Typography'
import { useEnv } from '../state/env'
import { addMonthsToDay, ymdOfDay } from '../engine/time'
import { monthWeekStarts } from '../state/range'
import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react'

type Props = { anchorDay: number; today: number; rangeFrom: number; rangeTo: number; counts: ReadonlyMap<number, number>; onPick: (day: number) => void; onMonth: (day: number) => void }

export function MiniMonth({ anchorDay, today, onPick, onMonth }: Props) {
  const { fmt, t, weekStart } = useEnv()
  const weeks = monthWeekStarts(anchorDay, weekStart)
  const month = ymdOfDay(anchorDay).month
  return (
    <Box role="group" aria-label={t('cal.mini.label')} sx={{ px: 0.5 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', pl: 1 }}>
        <Typography sx={{ flex: 1, fontSize: 14, fontWeight: 500 }}>{fmt.monthYear(anchorDay)}</Typography>
        <IconButton small icon={ChevronLeftIcon} label={t('cal.previous')} onClick={() => onMonth(addMonthsToDay(anchorDay, -1))} />
        <IconButton small icon={ChevronRightIcon} label={t('cal.next')} onClick={() => onMonth(addMonthsToDay(anchorDay, 1))} />
      </Box>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', mt: 0.5, textAlign: 'center' }}>
        {Array.from({ length: 7 }, (_, i) => (weeks[0] ?? 0) + i).map((day) => (
          <Typography key={day} sx={{ fontSize: 11, color: 'text.secondary', textTransform: 'uppercase', height: 24, lineHeight: '24px' }}>
            {fmt.weekdayShort(day).slice(0, 1)}
          </Typography>
        ))}
        {weeks.map((weekFirst) => (
          <Box key={weekFirst} sx={{ display: 'contents' }}>
            {Array.from({ length: 7 }, (_, i) => weekFirst + i).map((day) => {
              const isToday = day === today
              const other = ymdOfDay(day).month !== month
              return (
                <Pressable
                  key={day}
                  onClick={() => onPick(day)}
                  aria-label={fmt.dayLong(day)}
                  aria-current={isToday ? 'date' : undefined}
                  sx={{
                    position: 'relative',
                    height: 28,
                    width: 28,
                    mx: 'auto',
                    borderRadius: '50%',
                    fontSize: 12,
                    color: isToday ? 'primary.contrastText' : other ? 'text.secondary' : 'text.primary',
                    bgcolor: isToday ? 'primary.main' : 'transparent',
                    fontWeight: isToday ? 500 : 400,
                    '&:hover': { bgcolor: isToday ? 'primary.main' : 'action.hover' },
                  }}
                >
                  {ymdOfDay(day).day}
                </Pressable>
              )
            })}
          </Box>
        ))}
      </Box>
    </Box>
  )
}
