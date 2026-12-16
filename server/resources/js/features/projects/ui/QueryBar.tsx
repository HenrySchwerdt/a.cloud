import { useState } from 'react'
import { router } from '@inertiajs/react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import type { IssueFilterView } from '@/types/api'
import { Button } from '@/ui/Button'
import { SearchInput } from '@/ui/kit'
import { notify } from '@/ui/hooks/snackbar'
import { projectsApi } from '../data/projectsApi'
import { useProjectsT } from '../messages'
import { act } from '../model/act'
import { withParam } from '../model/nav'
import { FilterDialog } from './FilterDialog'
import { Icon } from '@/ui/Icon'
import { SearchIcon, Trash2Icon } from 'lucide-react'

type Props = { url: string; query: string; error: string | null; total: number; filters: IssueFilterView[] }

export function QueryBar({ url, query, error, total, filters }: Props) {
  const t = useProjectsT()
  const [saving, setSaving] = useState(false)
  const saved = filters.find((filter) => filter.query === query)
  const run = (q: string) => router.visit(withParam(withParam(url, 'q', q || null), 'offset', null), { preserveState: true, preserveScroll: true, replace: true })
  return (
    <Box sx={{ display: 'grid', gap: 1 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
        <Box component="form" key={query} onSubmit={(event) => { event.preventDefault(); run(String(new FormData(event.currentTarget).get('q') ?? '')) }} sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 2, height: 44, borderRadius: 2, bgcolor: 'action.hover', flex: 1, maxWidth: 720, outline: error ? '2px solid' : 'none', outlineColor: 'error.main' }}>
          <Icon icon={SearchIcon} size={20} />
          <SearchInput name="q" autoFocus={query === '' && url.includes('/search')} defaultValue={query} placeholder={t('prj.query.placeholder')} inputProps={{ 'aria-label': t('prj.query.label'), spellCheck: false }} />
        </Box>
        <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>{t.plural('prj.query.results', total)}</Typography>
        {query && !saved ? <Button variant="tonal" onClick={() => setSaving(true)}>{t('prj.filter.save')}</Button> : null}
        {saved?.mine ? <Button variant="text" icon={Trash2Icon} onClick={() => void act(() => projectsApi.deleteFilter(saved.id).then(() => notify(t('prj.filter.deleted'))))}>{t('prj.filter.delete')}</Button> : null}
      </Box>
      {error ? <Typography role="alert" sx={{ fontSize: 13, color: 'error.main' }}>{error}</Typography> : null}
      {saving ? <FilterDialog query={query} onClose={() => setSaving(false)} /> : null}
    </Box>
  )
}
