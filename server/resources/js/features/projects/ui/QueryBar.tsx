import { useRef, useState } from 'react'
import { router } from '@inertiajs/react'
import type { IssueFilterView } from '@/types/api'
import { Button } from '@/ui/Button'
import { SearchField } from '@/ui/kit'
import { notify } from '@/ui/hooks/snackbar'
import { projectsApi } from '../data/projectsApi'
import { useProjectsT } from '../messages'
import { act } from '../model/act'
import { withParam } from '../model/nav'
import { FilterDialog } from './FilterDialog'
import { DownloadIcon, Trash2Icon } from 'lucide-react'

type Props = { url: string; query: string; error: string | null; total: number; filters: IssueFilterView[] }

export function QueryBar({ url, query, error, total, filters }: Props) {
  const t = useProjectsT()
  const [saving, setSaving] = useState(false)
  const field = useRef<HTMLInputElement>(null)
  const saved = filters.find((filter) => filter.query === query)
  const run = (q: string) => router.visit(withParam(withParam(url, 'q', q || null), 'offset', null), { preserveState: true, preserveScroll: true, replace: true })
  return (
    <div className="grid gap-1">
      <div className="flex items-center gap-3">
        <div className="flex-1 sm:max-w-180">
          <SearchField key={query} label={t('prj.query.label')} placeholder={t('prj.query.placeholder')} defaultValue={query} inputRef={field} onSubmit={() => run(field.current?.value ?? '')} inputProps={{ autoFocus: query === '' && url.includes('/search'), spellCheck: false, 'aria-invalid': error ? true : undefined }} />
        </div>
        <span className="text-sm text-muted-foreground">{t.plural('prj.query.results', total)}</span>
        <Button variant="quiet" compact icon={DownloadIcon} href={`/projects/export?q=${encodeURIComponent(query)}`} download>{t('prj.export.action')}</Button>
        {query && !saved ? <Button variant="outlined" compact onClick={() => setSaving(true)}>{t('prj.filter.save')}</Button> : null}
        {saved?.mine ? <Button variant="quiet" compact icon={Trash2Icon} onClick={() => void act(() => projectsApi.deleteFilter(saved.id).then(() => notify(t('prj.filter.deleted'))))}>{t('prj.filter.delete')}</Button> : null}
      </div>
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
      {saving ? <FilterDialog query={query} onClose={() => setSaving(false)} /> : null}
    </div>
  )
}
