import Box from '@mui/material/Box'
import Link from '@mui/material/Link'
import Typography from '@mui/material/Typography'
import { useLocale, useT } from '@/i18n'
import { Button } from '@/ui/Button'
import { clock, relative } from './format'
import type { HomeEvent, HomeEvents } from './types'

const JOIN_WINDOW_MS = 15 * 60_000

function status(event: HomeEvent, now: number): 'past' | 'now' | 'next' | 'later' {
  if (event.finished || event.endMs <= now) return 'past'
  if (event.startMs <= now) return 'now'
  return 'later'
}

export function Schedule({ events, now }: { events: HomeEvents; now: number }) {
  const t = useT()
  const locale = useLocale()
  const upcoming = events.items.filter((event) => event.endMs > now || event.allDay)
  const next = upcoming.find((event) => !event.allDay && event.startMs > now)
  return (
    <Box component="section" aria-labelledby="home-next">
      <Typography id="home-next" variant="h6" component="h2" sx={{ fontSize: 18, fontWeight: 500, color: 'text.primary', mb: 1 }}>
        {t(events.day === 'today' ? 'home.next.today' : 'home.next.tomorrow')}
      </Typography>
      {events.items.length === 0 && !events.tomorrow ? (
        <Typography variant="body1" color="text.secondary">
          {t('home.next.none')}
        </Typography>
      ) : (
        <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
          {events.items.map((event) => {
            const state = status(event, now)
            const isNext = next?.id === event.id
            return (
              <Box
                component="li"
                key={event.id}
                sx={{ display: 'grid', gridTemplateColumns: '64px 1fr auto', alignItems: 'baseline', columnGap: 2, py: state === 'past' ? 0.5 : 1, borderTop: '1px solid', borderColor: 'divider', opacity: state === 'past' ? 0.55 : 1, '& .MuiTypography-root': state === 'past' ? { fontSize: 13 } : undefined, '&:first-of-type': { borderTop: 0 } }}
              >
                <Typography variant="body1" sx={{ color: state === 'now' ? 'primary.main' : 'text.secondary', fontWeight: state === 'now' ? 500 : 400, fontVariantNumeric: 'tabular-nums' }}>
                  {event.allDay ? t('home.allDay') : clock(event.startMs, locale)}
                </Typography>
                <Box sx={{ minWidth: 0 }}>
                  <Typography variant="body1" noWrap sx={{ fontWeight: state === 'now' || isNext ? 500 : 400, color: 'text.primary' }}>
                    {event.title}
                  </Typography>
                  {event.location !== '' ? (
                    <Typography variant="body2" color="text.secondary" noWrap>
                      {event.location}
                    </Typography>
                  ) : null}
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                  {state === 'now' ? (
                    <Typography variant="body2" sx={{ color: 'primary.main', fontWeight: 500 }}>
                      {t('home.now')}
                    </Typography>
                  ) : isNext ? (
                    <Typography variant="body2" color="text.secondary">
                      {relative(event.startMs, now, locale)}
                    </Typography>
                  ) : null}
                  {event.joinUrl && (state === 'now' || (event.startMs > now && event.startMs - now <= JOIN_WINDOW_MS)) ? (
                    <Button variant="tonal" href={event.joinUrl}>
                      {t('home.join')}
                    </Button>
                  ) : null}
                </Box>
              </Box>
            )
          })}
        </Box>
      )}
      {events.tomorrow && upcoming.length === 0 ? (
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          {t('home.next.tomorrowAt', { time: clock(events.tomorrow.startMs, locale), title: events.tomorrow.title })}
        </Typography>
      ) : null}
      <Link href="/calendar" underline="hover" variant="body2" sx={{ display: 'inline-block', mt: 1 }}>
        {t('home.openCalendar')}
      </Link>
    </Box>
  )
}
