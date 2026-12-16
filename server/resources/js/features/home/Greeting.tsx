import { router } from '@inertiajs/react'
import Box from '@mui/material/Box'
import InputBase from '@mui/material/InputBase'
import Typography from '@mui/material/Typography'
import { useLocale, useT } from '@/i18n'
import { Icon } from '@/ui/Icon'
import { longDate } from './format'

function partOfDay(hour: number): 'morning' | 'day' | 'evening' {
  if (hour < 11) return 'morning'
  if (hour < 18) return 'day'
  return 'evening'
}

export function Greeting({ name, now }: { name: string; now: number }) {
  const t = useT()
  const locale = useLocale()
  const first = name.split(' ')[0] ?? name
  const greeting = t(`home.greeting.${partOfDay(new Date(now).getHours())}`, { name: first })
  return (
    <Box component="header" sx={{ pt: { xs: 3, md: 6 }, pb: { xs: 3, md: 4 } }}>
      <Typography variant="h4" component="h1" sx={{ fontWeight: 400, fontSize: { xs: 28, md: 36 }, lineHeight: 1.25 }}>
        {greeting}
      </Typography>
      <Typography variant="body1" color="text.secondary" sx={{ mt: 0.5, fontSize: 16 }}>
        {longDate(now, locale)}
      </Typography>
      <Box
        component="form"
        role="search"
        onSubmit={(event) => {
          event.preventDefault()
          const q = String(new FormData(event.currentTarget).get('q') ?? '').trim()
          if (q !== '') router.get('/files/search', { q })
        }}
        sx={{ mt: 3, display: 'flex', alignItems: 'center', gap: 1.5, px: 2.5, height: 56, maxWidth: 720, borderRadius: 28, backgroundColor: 'surfaceContainer.main', '&:focus-within': { boxShadow: 1, backgroundColor: 'background.paper' } }}
      >
        <Icon name="search" size={24} sx={{ color: 'text.secondary' }} />
        <InputBase name="q" fullWidth placeholder={t('home.search')} slotProps={{ input: { 'aria-label': t('home.search') } }} sx={{ fontSize: 16 }} />
      </Box>
    </Box>
  )
}
