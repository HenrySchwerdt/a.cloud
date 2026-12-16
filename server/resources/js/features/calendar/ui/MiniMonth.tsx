import Box from '@mui/material/Box'
import ButtonBase from '@mui/material/ButtonBase'
import IconButton from '@mui/material/IconButton'
import Typography from '@mui/material/Typography'
import { useEnv } from '../state/env'
import { addMonthsToDay, ymdOfDay, isoWeekNumber } from '../engine/time'
import { monthWeekStarts } from '../state/range'
import { CalendarIcon } from './CalendarIcon'

type Props = { anchorDay: number; today: number; rangeFrom: number; rangeTo: number; counts: ReadonlyMap<number, number>; onPick: (day: number) => void; onMonth: (day: number) => void }

export function MiniMonth({ anchorDay, today, rangeFrom, rangeTo, counts, onPick, onMonth }: Props) {
  const { fmt, t, weekStart } = useEnv()
  const weeks = monthWeekStarts(anchorDay, weekStart)
  const month = ymdOfDay(anchorDay).month
  return (
    <Box role="group" aria-label={t('cal.mini.label')} sx={{ px: 0.5 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', pl: 1 }}>
        <Typography sx={{ flex: 1, fontSize: 14, fontWeight: 500 }}>{fmt.monthYear(anchorDay)}</Typography>
        <IconButton size="small" aria-label={t('cal.previous')} onClick={() => onMonth(addMonthsToDay(anchorDay, -1))}>
          <CalendarIcon name="chevron_left" size={20} />
        </IconButton>
        <IconButton size="small" aria-label={t('cal.next')} onClick={() => onMonth(addMonthsToDay(anchorDay, 1))}>
          <CalendarIcon name="chevron_right" size={20} />
        </IconButton>
      </Box>
      <Box sx={{ display: 'grid', gridTemplateColumns: '22px repeat(7, 1fr)', mt: 0.5, textAlign: 'center' }}>
        <span />
        {Array.from({ length: 7 }, (_, i) => (weeks[0] ?? 0) + i).map((day) => (
          <Typography key={day} sx={{ fontSize: 11, color: 'text.secondary', textTransform: 'uppercase', height: 24, lineHeight: '24px' }}>
            {fmt.weekdayShort(day).slice(0, 2)}
          </Typography>
        ))}
        {weeks.map((weekFirst) => (
          <Box key={weekFirst} sx={{ display: 'contents' }}>
            <Typography sx={{ fontSize: 10, color: 'text.secondary', lineHeight: '30px' }}>{isoWeekNumber(weekFirst + 3)}</Typography>
            {Array.from({ length: 7 }, (_, i) => weekFirst + i).map((day) => {
              const inRange = day >= rangeFrom && day < rangeTo
              const isToday = day === today
              const other = ymdOfDay(day).month !== month
              return (
                <ButtonBase
                  key={day}
                  onClick={() => onPick(day)}
                  aria-label={fmt.dayLong(day)}
                  aria-current={isToday ? 'date' : undefined}
                  sx={{
                    position: 'relative',
                    height: 30,
                    width: '100%',
                    maxWidth: 30,
                    mx: 'auto',
                    borderRadius: '50%',
                    fontSize: 12,
                    color: isToday ? 'primary.contrastText' : other ? 'text.secondary' : 'text.primary',
                    bgcolor: isToday ? 'primary.main' : inRange ? 'secondaryContainer.main' : 'transparent',
                    fontWeight: isToday ? 500 : 400,
                    '&:hover': { bgcolor: isToday ? 'primary.main' : 'action.hover' },
                  }}
                >
                  {ymdOfDay(day).day}
                  {(counts.get(day) ?? 0) > 0 && !isToday ? <Box sx={{ position: 'absolute', bottom: 3, width: 3, height: 3, borderRadius: '50%', bgcolor: 'text.secondary', opacity: 0.6 }} /> : null}
                </ButtonBase>
              )
            })}
          </Box>
        ))}
      </Box>
    </Box>
  )
}
