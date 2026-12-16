import { router } from '@inertiajs/react'
import { call } from '@/http/client'
import { notifyError } from '@/ui/hooks/snackbar'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useLocale, useT, type Translator } from '@/i18n'
import { Button } from '@/ui/Button'
import { deviceLabel } from '@/i18n/device'
import { Icon, type LucideIcon } from '@/ui/Icon'
import { useFormat } from '@/i18n'
import { clock, shortDay } from './format'
import type { WaitingItem } from './types'
import { CalendarDaysIcon, CloudIcon, ShieldIcon, UsersIcon } from 'lucide-react'

type Line = { icon: LucideIcon; title: string; detail: string; action: string; href: string }

function lineOf(item: WaitingItem, t: Translator, locale: 'de' | 'en', bytes: (n: number) => string): Line {
  switch (item.kind) {
    case 'invitation':
      return { icon: CalendarDaysIcon, title: t('home.waiting.invitation', { title: item.title }), detail: `${t('home.waiting.from', { name: item.organizer })} · ${shortDay(item.startMs, locale)}, ${clock(item.startMs, locale)}`, action: t('home.waiting.answer'), href: '/calendar' }
    case 'shared':
      return { icon: UsersIcon, title: t('home.waiting.shared', { name: item.name }), detail: t('home.waiting.from', { name: item.by }), action: t('home.waiting.open'), href: item.isDir ? `/files/folders/${item.fileId}` : `/files/shared` }
    case 'notice':
      return { icon: ShieldIcon, title: t('notices.newDevice', { device: deviceLabel(t, item.details.userAgent ?? '') ?? t('sessions.unknownDevice'), ip: item.details.address ?? '' }), detail: '', action: t('home.waiting.review'), href: '/account/security' }
    case 'storage':
      return { icon: CloudIcon, title: t('home.waiting.storage', { used: bytes(item.usedBytes), quota: bytes(item.quotaBytes) }), detail: '', action: t('home.waiting.manage'), href: '/files/trash' }
  }
}

export function Waiting({ items }: { items: WaitingItem[] }) {
  const t = useT()
  const locale = useLocale()
  const format = useFormat()
  const answer = (eventId: string, status: 'accepted' | 'declined') => {
    const [calendar = '', ...rest] = eventId.split('/')
    return call<null>('post', `/calendar/calendars/${encodeURIComponent(calendar)}/events/${encodeURIComponent(rest.join('/'))}/rsvp`, { status }).then(() => router.reload({ only: ['home'] }), () => notifyError(t('error.generic')))
  }
  return (
    <Box component="section" aria-labelledby="home-waiting">
      <Typography id="home-waiting" variant="h6" component="h2" sx={{ mb: 1 }}>
        {t('home.waiting.title')}
      </Typography>
      <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
        {items.map((item) => {
          const line = lineOf(item, t, locale, format.bytes)
          return (
            <Box component="li" key={item.id} sx={{ display: 'grid', gridTemplateColumns: item.kind === 'invitation' ? '1fr' : '1fr auto', rowGap: 1, alignItems: 'center', columnGap: 2, py: 1, borderTop: '1px solid', borderColor: 'divider', '&:first-of-type': { borderTop: 0 } }}>
              <Box sx={{ minWidth: 0, display: 'flex', gap: 1.5, alignItems: 'flex-start' }}>
                <Box component="span" sx={{ display: 'inline-flex', flex: 'none', color: 'text.secondary', mt: '2px' }}><Icon icon={line.icon} size={20} /></Box>
                <Box sx={{ minWidth: 0 }}>
                  <Typography variant="body1" sx={{ overflowWrap: 'anywhere' }}>
                    {line.title}
                  </Typography>
                  {line.detail !== '' ? (
                    <Typography variant="body2" color="text.secondary">
                      {line.detail}
                    </Typography>
                  ) : null}
                </Box>
              </Box>
              {item.kind === 'invitation' ? (
                <Box sx={{ display: 'flex', gap: 0.5, pl: 4.25 }}>
                  <Button variant="tonal" onClick={() => void answer(item.eventId, 'accepted')}>
                    {t('home.waiting.accept')}
                  </Button>
                  <Button variant="text" onClick={() => void answer(item.eventId, 'declined')}>
                    {t('home.waiting.decline')}
                  </Button>
                </Box>
              ) : (
                <Button variant="text" href={line.href}>
                  {line.action}
                </Button>
              )}
            </Box>
          )
        })}
      </Box>
    </Box>
  )
}
