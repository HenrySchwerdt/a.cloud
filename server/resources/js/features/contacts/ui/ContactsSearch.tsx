import { useRef } from 'react'
import { router, usePage } from '@inertiajs/react'
import Paper from '@mui/material/Paper'
import { IconButton } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import { useHotkeys } from '@/ui/hooks/useHotkeys'
import { SearchInput } from '@/ui/kit'
import { useContactsT } from '../messages'
import { hrefOf, viewOf } from '../model/route'
import { setSearchText, useSearchText } from '../state/query'

export function ContactsSearch() {
  const t = useContactsT()
  const { url } = usePage()
  const value = useSearchText()
  const inputRef = useRef<HTMLInputElement>(null)
  useHotkeys((event) => {
    if (event.key !== '/') return
    event.preventDefault()
    inputRef.current?.focus()
  })
  const change = (text: string) => {
    setSearchText(text)
    const view = viewOf(url)
    if (text && view.kind !== 'list') router.push({ url: hrefOf({ kind: 'list', label: null, book: null }), preserveState: true })
  }
  return (
    <Paper
      component="form"
      role="search"
      elevation={0}
      onSubmit={(event) => event.preventDefault()}
      sx={{ display: 'flex', alignItems: 'center', height: 48, pl: 2, pr: 1, gap: 1.5, width: '100%', maxWidth: 720, borderRadius: '24px', backgroundColor: 'surfaceContainerHigh', '&:hover': { boxShadow: 1 }, '&:focus-within': { backgroundColor: 'background.paper', boxShadow: 2 } }}
    >
      <Icon name="search" sx={{ color: 'text.secondary' }} />
      <SearchInput
        inputRef={inputRef}
        placeholder={t('con.search.placeholder')}
        value={value}
        autoComplete="off"
        onChange={(event) => change(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Escape') change('')
        }}
        slotProps={{ input: { 'aria-label': t('con.search.label'), enterKeyHint: 'search' } }}
      />
      {value ? <IconButton small icon="close" label={t('con.search.clear')} onClick={() => change('')} /> : null}
    </Paper>
  )
}
