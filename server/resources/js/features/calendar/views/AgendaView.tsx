import Box from '@mui/material/Box'
import { Pressable } from '@/ui/kit'
import Typography from '@mui/material/Typography'
import { useEnv } from '../state/env'
import type { Occurrence } from '../engine/occurrence'
import { swatchFor } from '../ui/palette'

type Props = {
  fromDay: number
  toDay: number
  today: number
  occurrences: readonly Occurrence[]
  colors: ReadonlyMap<string, string>
  onOpen: (id: string, at: { x: number; y: number }) => void
  emptyText: string
}

export function AgendaView({ fromDay, toDay, today, occurrences, colors, onOpen, emptyText }: Props) {
  const { fmt, t } = useEnv()
  const days = Array.from({ length: toDay - fromDay }, (_, index) => fromDay + index)
  const groups = days.map((day) => ({ day, items: occurrences.filter((o) => o.startDay <= day && o.endDay > day) })).filter((group) => group.items.length > 0)
  if (groups.length === 0) {
    return (
      <Typography color="text.secondary" sx={{ p: 3 }}>
        {emptyText}
      </Typography>
    )
  }
  return (
    <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, overflowY: 'auto', height: '100%' }} aria-label={t('cal.view.agenda')}>
      {groups.map(({ day, items }) => (
        <Box component="li" key={day} sx={{ display: 'flex', gap: 2, px: { xs: 1.5, md: 3 }, py: 1.25, borderBottom: 1, borderColor: 'divider' }}>
          <Box sx={{ width: { xs: 48, md: 160 }, flex: 'none', display: 'flex', alignItems: 'baseline', gap: 1.5, flexDirection: { xs: 'column', md: 'row' }, color: day === today ? 'primary.main' : 'text.primary' }}>
            <Typography sx={{ fontSize: { xs: 22, md: 26 }, lineHeight: 1, fontWeight: day === today ? 500 : 400 }}>{fmt.dayNumber(day)}</Typography>
            <Typography sx={{ fontSize: 12, fontWeight: 500, textTransform: 'uppercase', letterSpacing: 0.6 }}>{fmt.weekdayShort(day)}</Typography>
          </Box>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            {items.map((o) => (
              <Pressable key={`${o.id}@${day}`} onClick={(event) => { const rect = event.currentTarget.getBoundingClientRect(); onOpen(o.id, { x: rect.left, y: rect.bottom }) }} sx={{ display: 'flex', width: '100%', justifyContent: 'flex-start', borderRadius: 2, gap: 2, py: 0.5, px: 1, '&:hover': { bgcolor: 'action.hover' } }}>
                <Box sx={{ width: 12, height: 12, borderRadius: '50%', flex: 'none', bgcolor: swatchFor(o.color ?? colors.get(o.calendarId) ?? '#039be5').fill }} />
                <Typography variant="body2" sx={{ width: { xs: 96, md: 140 }, flex: 'none', color: 'text.secondary' }}>
                  {o.allDay ? t('cal.allDay') : `${fmt.time(o.startMs)} – ${fmt.time(o.endMs)}`}
                </Typography>
                <Typography variant="body1" noWrap sx={{ flex: 1, fontWeight: 500, textDecoration: o.myStatus === 'declined' ? 'line-through' : 'none' }}>
                  {o.title || t('cal.noTitle')}
                </Typography>
                {o.location ? (
                  <Typography variant="body2" color="text.secondary" noWrap sx={{ maxWidth: 220, display: { xs: 'none', md: 'block' } }}>
                    {o.location}
                  </Typography>
                ) : null}
              </Pressable>
            ))}
          </Box>
        </Box>
      ))}
    </Box>
  )
}
