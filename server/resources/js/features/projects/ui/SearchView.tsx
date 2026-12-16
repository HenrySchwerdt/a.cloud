import type { IssueFilterView, IssuePage } from '@/types/api'
import { EmptyState } from '@/ui/EmptyState'
import { RowItem, RowList } from '@/ui/RowList'
import { cn } from '@/ui/shadcn/utils'
import { useProjectsT } from '../messages'
import { useFormatter } from '../model/format'
import { goTo, issueUrl } from '../model/nav'
import { IssueKey, Person, PriorityIcon } from './Glyphs'
import { QueryBar } from './QueryBar'
import { SearchIcon } from 'lucide-react'

type Props = { url: string; result: IssuePage; query: string; error: string | null; filters: IssueFilterView[] }

export function SearchView({ url, result, query, error, filters }: Props) {
  const t = useProjectsT()
  const format = useFormatter()
  return (
    <div className="grid max-w-300 gap-4 px-6 py-4">
      <QueryBar url={url} query={query} error={error} total={result.total} filters={filters} />
      {query === '' ? <p className="max-w-160 text-sm text-muted-foreground">{t('prj.query.help')}</p> : null}
      {query !== '' && result.issues.length === 0 && !error ? <EmptyState icon={SearchIcon} title={t('prj.list.empty')} body={t('prj.list.emptyBody')} /> : null}
      {result.issues.length > 0 ? (
        <RowList label={t('prj.nav.search')}>
          {result.issues.map((issue) => (
            <RowItem key={issue.id} href={issueUrl(issue.projectKey, issue.key)} onClick={() => goTo(issueUrl(issue.projectKey, issue.key))}>
              <PriorityIcon value={issue.priority} />
              <span className="w-24 shrink-0"><IssueKey value={issue.key} resolved={issue.resolved} /></span>
              <span className={cn('min-w-0 flex-1 truncate', issue.resolved && 'text-muted-foreground line-through')}>{issue.summary}</span>
              <Person name={issue.assigneeName} id={issue.assigneeId} size={20} />
              <span className="w-24 text-right text-xs text-muted-foreground">{format.date(issue.updatedAt)}</span>
            </RowItem>
          ))}
        </RowList>
      ) : null}
    </div>
  )
}
