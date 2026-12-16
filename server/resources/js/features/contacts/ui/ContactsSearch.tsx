import { useRef, useState } from 'react'
import { router, usePage } from '@inertiajs/react'
import { useDebouncedCallback } from '@/ui/hooks/useDebouncedCallback'
import { useHotkeys } from '@/ui/hooks/useHotkeys'
import { SearchField } from '@/ui/kit'
import { useContactsT } from '../messages'
import { hrefOf, listView, viewOf } from '../model/route'

const VIEW_PROPS = ['counts', 'list', 'contact', 'duplicates']

export function ContactsSearch() {
  const t = useContactsT()
  const { url } = usePage()
  const view = viewOf(url)
  const fromUrl = view.kind === 'list' ? view.q : ''
  const [typed, setTyped] = useState<{ text: string; base: string } | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const text = typed && (fromUrl === typed.base || fromUrl === typed.text.trim()) ? typed.text : fromUrl
  useHotkeys((event) => {
    if (event.key !== '/') return
    event.preventDefault()
    inputRef.current?.focus()
  })
  const visit = useDebouncedCallback((q: string) => {
    setTyped((current) => (current ? { ...current, base: q.trim() } : current))
    const base = view.kind === 'list' ? view : null
    router.visit(hrefOf(listView({ ...(base ?? {}), q: q.trim(), offset: 0 })), { replace: view.kind === 'list', preserveState: true, only: VIEW_PROPS })
  }, 200)
  const change = (next: string) => {
    setTyped({ text: next, base: fromUrl })
    visit(next)
  }
  return (
    <SearchField
      inputRef={inputRef}
      label={t('con.search.label')}
      placeholder={t('con.search.placeholder')}
      clearLabel={t('con.search.clear')}
      value={text}
      maxWidth={720}
      onChange={change}
      onClear={() => change('')}
      onKeyDown={(event) => {
        if (event.key === 'Escape') change('')
      }}
    />
  )
}
