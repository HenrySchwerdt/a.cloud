import { useRef, useState } from 'react'
import { router } from '@inertiajs/react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import type { IssueFilterView } from '@/types/api'
import { Button } from '@/ui/Button'
import { SearchField } from '@/ui/kit'
import { notify } from '@/ui/hooks/snackbar'
import { projectsApi } from '../data/projectsApi'
import { useProjectsT } from '../messages'
import { act } from '../model/act'
import { withParam } from '../model/nav'
import { FilterDialog } from './FilterDialog'

type SearchProps = { query: string; label: string; placeholder: string; autoFocus?: boolean; onSubmit: (text: string) => void }

export function SubmitSearch({ query, label, placeholder, autoFocus, onSubmit }: SearchProps) {
  const input = useRef<HTMLInputElement>(null)
  return <SearchField label={label} placeholder={placeholder} defaultValue={query} inputRef={input} onSubmit={() => onSubmit(input.current?.value ?? '')} inputProps={{ spellCheck: false, autoFocus }} />
}

type Props = { url: string; query: string; error: string | null; total: number; filters: IssueFilterView[] }

export function QueryBar({ url, query, error, total, filters }: Props) {
  const t = useProjectsT()
  const [saving, setSaving] = useState(false)
  const saved = filters.find((filter) => filter.query === query)
  const run = (q: string) => router.visit(withParam(withParam(url, 'q', q || null), 'offset', null), { preserveState: true, preserveScroll: true, replace: true })
  return (
    <Box sx={{ display: 'grid', gap: 1 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <Box sx={{ flex: 1, maxWidth: 720, borderRadius: 2, outline: error ? '1px solid' : 'none', outlineColor: 'error.main' }}>
          <SubmitSearch key={query} query={query} label={t('prj.query.label')} placeholder={t('prj.query.placeholder')} autoFocus={query === '' && url.includes('/search')} onSubmit={run} />
        </Box>
        <Typography noWrap sx={{ fontSize: 13, color: 'text.secondary', flex: 'none' }}>{t.plural('prj.query.results', total)}</Typography>
        {query && !saved ? <Button variant="outlined" onClick={() => setSaving(true)}>{t('prj.filter.save')}</Button> : null}
        {saved?.mine ? <Button variant="text" icon="delete" onClick={() => void act(() => projectsApi.deleteFilter(saved.id).then(() => notify(t('prj.filter.deleted'))))}>{t('prj.filter.delete')}</Button> : null}
      </Box>
      {error ? <Typography role="alert" sx={{ fontSize: 13, color: 'error.main' }}>{error}</Typography> : null}
      {saving ? <FilterDialog query={query} onClose={() => setSaving(false)} /> : null}
    </Box>
  )
}
