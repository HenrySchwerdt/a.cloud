import { useState } from 'react'
import { router } from '@inertiajs/react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useLocale, useT } from '@/i18n'
import { SearchField } from '@/ui/kit'
import { longDate } from './format'

function partOfDay(hour: number): 'morning' | 'day' | 'evening' {
  if (hour < 11) return 'morning'
  if (hour < 18) return 'day'
  return 'evening'
}

export function Greeting({ name, now }: { name: string; now: number }) {
  const t = useT()
  const locale = useLocale()
  const [text, setText] = useState('')
  const first = name.split(' ')[0] ?? name
  const greeting = t(`home.greeting.${partOfDay(new Date(now).getHours())}`, { name: first })
  const submit = () => {
    const q = text.trim()
    if (q !== '') router.get('/files/search', { q })
  }
  return (
    <Box component="header" sx={{ pb: 2 }}>
      <Typography variant="h4" component="h1">
        {greeting}
      </Typography>
      <Typography variant="body1" color="text.secondary">
        {longDate(now, locale)}
      </Typography>
      <Box sx={{ mt: 2 }}>
        <SearchField label={t('home.search')} placeholder={t('home.search')} clearLabel={t('search.clear')} value={text} onChange={setText} onClear={() => setText('')} onSubmit={submit} />
      </Box>
    </Box>
  )
}
