import { useState } from 'react'
import { router } from '@inertiajs/react'
import type { IssueFilterView, ProjectConfigView } from '@/types/api'
import { Button } from '@/ui/Button'
import { SearchField, TagChip } from '@/ui/kit'
import { notify } from '@/ui/hooks/snackbar'
import { projectsApi } from '../data/projectsApi'
import { useProjectsT } from '../messages'
import { act } from '../model/act'
import { withParam } from '../model/nav'
import { suggest } from '../model/suggest'
import { FilterDialog } from './FilterDialog'
import { ShareFilterDialog } from './ShareFilterDialog'
import { DownloadIcon, Trash2Icon } from 'lucide-react'

type Props = { url: string; query: string; error: string | null; total: number; filters: IssueFilterView[]; config?: ProjectConfigView }

export function QueryBar({ url, query, error, total, filters, config }: Props) {
  const t = useProjectsT()
  const [dialog, setDialog] = useState<'save' | 'rename' | 'share' | null>(null)
  const [typed, setTyped] = useState<{ base: string; text: string } | null>(null)
  const value = typed && typed.base === query ? typed.text : query
  const hints = suggest(value, config)
  const saved = filters.find((filter) => filter.query === query)
  const run = (q: string) => router.visit(withParam(withParam(url, 'q', q || null), 'offset', null), { preserveState: true, preserveScroll: true, replace: true })
  return (
    <div className="grid gap-1">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex-1 sm:max-w-180">
          <SearchField label={t('prj.query.label')} placeholder={t('prj.query.placeholder')} value={value} onChange={(text) => setTyped({ base: query, text })} onSubmit={() => run(value)} inputProps={{ autoFocus: query === '' && url.includes('/search'), spellCheck: false, 'aria-invalid': error ? true : undefined }} />
        </div>
        <span className="text-sm text-muted-foreground">{t.plural('prj.query.results', total)}</span>
        <Button variant="quiet" compact icon={DownloadIcon} href={`/projects/export?q=${encodeURIComponent(query)}`} download>{t('prj.export.action')}</Button>
        {query && !saved ? <Button variant="outlined" compact onClick={() => setDialog('save')}>{t('prj.filter.save')}</Button> : null}
        {saved?.mine ? <Button variant="quiet" compact onClick={() => setDialog('rename')}>{t('prj.filter.renameAction')}</Button> : null}
        {saved?.mine ? <Button variant="quiet" compact onClick={() => setDialog('share')}>{t('prj.filter.shareAction')}</Button> : null}
        {saved?.mine ? <Button variant="quiet" compact icon={Trash2Icon} onClick={() => void act(() => projectsApi.deleteFilter(saved.id).then(() => notify(t('prj.filter.deleted'))))}>{t('prj.filter.delete')}</Button> : null}
      </div>
      {hints.length > 0 ? <div className="flex flex-wrap gap-1" aria-label={t('prj.query.suggestions')}>{hints.map((hint) => <TagChip key={hint.text} label={hint.label} onClick={() => setTyped({ base: query, text: hint.text })} />)}</div> : null}
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
      {dialog === 'save' ? <FilterDialog query={query} onClose={() => setDialog(null)} /> : null}
      {dialog === 'rename' && saved ? <FilterDialog query={query} filter={saved} onClose={() => setDialog(null)} /> : null}
      {dialog === 'share' && saved ? <ShareFilterDialog filter={saved} onClose={() => setDialog(null)} /> : null}
    </div>
  )
}
