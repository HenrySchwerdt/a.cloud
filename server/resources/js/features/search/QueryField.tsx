import { useRef } from 'react'
import { router } from '@inertiajs/react'
import type { SearchKind } from '@/types/api'
import { useT } from '@/i18n'
import { SearchField } from '@/ui/kit'
import { resultsHref } from './route'

export function QueryField({ query, kinds }: { query: string; kinds: readonly SearchKind[] }) {
  const t = useT()
  const input = useRef<HTMLInputElement>(null)
  return <SearchField label={t('search.page.title')} placeholder={t('shell.palette.placeholder')} defaultValue={query} inputRef={input} onSubmit={() => router.get(resultsHref(input.current?.value.trim() ?? '', { kinds }))} maxWidth={360} />
}
