import { useState } from 'react'
import { router } from '@inertiajs/react'
import { useT } from '@/i18n'
import { SearchField } from '@/ui/kit'

function partOfDay(hour: number): 'morning' | 'day' | 'evening' {
  if (hour < 11) return 'morning'
  if (hour < 18) return 'day'
  return 'evening'
}

export function greetingOf(t: ReturnType<typeof useT>, name: string, now: number): string {
  const first = name.split(' ')[0] ?? name
  return t(`home.greeting.${partOfDay(new Date(now).getHours())}`, { name: first })
}

export function HomeSearch() {
  const t = useT()
  const [text, setText] = useState('')
  const submit = () => {
    const q = text.trim()
    if (q !== '') router.get('/files/search', { q })
  }
  return <SearchField label={t('home.search')} placeholder={t('home.search')} clearLabel={t('search.clear')} value={text} onChange={setText} onClear={() => setText('')} onSubmit={submit} maxWidth={360} />
}
