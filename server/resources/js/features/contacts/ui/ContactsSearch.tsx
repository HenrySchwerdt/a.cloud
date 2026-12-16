import { useRef } from 'react'
import { router, usePage } from '@inertiajs/react'
import { useHotkeys } from '@/ui/hooks/useHotkeys'
import { SearchField } from '@/ui/kit'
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
    <SearchField
      inputRef={inputRef}
      label={t('con.search.label')}
      placeholder={t('con.search.placeholder')}
      clearLabel={t('con.search.clear')}
      value={value}
      maxWidth={720}
      onChange={change}
      onClear={() => change('')}
      onKeyDown={(event) => {
        if (event.key === 'Escape') change('')
      }}
    />
  )
}
