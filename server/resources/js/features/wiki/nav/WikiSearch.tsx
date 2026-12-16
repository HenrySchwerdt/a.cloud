import Box from '@mui/material/Box'
import { useRef, useState } from 'react'
import { usePage } from '@inertiajs/react'
import Paper from '@mui/material/Paper'
import { useT } from '@/i18n'
import { IconButton } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import { useHotkeys } from '@/ui/hooks/useHotkeys'
import { SearchInput } from '@/ui/kit'
import { visit } from '../data/api'
import { SearchIcon, XIcon } from 'lucide-react'

export function WikiSearch() {
  const t = useT()
  const { props } = usePage<{ query?: string; hits?: unknown }>()
  const [typed, setTyped] = useState<string | null>(null)
  const value = typed ?? (props.hits ? (props.query ?? '') : '')
  const inputRef = useRef<HTMLInputElement>(null)
  useHotkeys((event) => {
    if (event.key !== '/') return
    event.preventDefault()
    inputRef.current?.focus()
  })
  return (
    <Paper
      component="form"
      role="search"
      elevation={0}
      onSubmit={(event) => {
        event.preventDefault()
        visit(`/wiki/search?q=${encodeURIComponent(value.trim())}`)
        setTyped(null)
      }}
      sx={{ display: 'flex', alignItems: 'center', height: 48, pl: 2, pr: 1, gap: 1.5, width: '100%', maxWidth: 720, borderRadius: 2, backgroundColor: 'surfaceContainerHigh', '&:hover': { boxShadow: 1 }, '&:focus-within': { backgroundColor: 'background.paper', boxShadow: 2 } }}
    >
      <Box component="span" sx={{ display: 'inline-flex', flex: 'none', color: 'text.secondary' }}><Icon icon={SearchIcon} /></Box>
      <SearchInput inputRef={inputRef} placeholder={t('wiki.search.placeholder')} value={value} autoComplete="off" onChange={(event) => setTyped(event.target.value)} slotProps={{ input: { 'aria-label': t('wiki.search.label'), enterKeyHint: 'search' } }} />
      {value ? <IconButton small icon={XIcon} label={t('wiki.search.clear')} onClick={() => setTyped('')} /> : null}
    </Paper>
  )
}
