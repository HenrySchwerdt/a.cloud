import type { HomeIssue } from '@/types/api'
import { RowItem, RowList } from '@/ui/RowList'
import { useProjectsT } from '../messages'
import { goTo, issueUrl } from '../model/nav'
import { IssueKey, PriorityIcon } from './Glyphs'

export function HomeIssues({ issues }: { issues: HomeIssue[] }) {
  const t = useProjectsT()
  return (
    <section aria-labelledby="home-issues" className="grid gap-2">
      <h2 id="home-issues" className="text-md font-semibold">{t('prj.work.assigned')}</h2>
      <RowList label={t('prj.work.assigned')}>
        {issues.map((issue) => (
          <RowItem key={issue.key} href={issueUrl(issue.projectKey, issue.key)} onClick={() => goTo(issueUrl(issue.projectKey, issue.key))}>
            <PriorityIcon value={issue.priority} />
            <span className="w-24 shrink-0"><IssueKey value={issue.key} /></span>
            <span className="min-w-0 flex-1 truncate">{issue.summary}</span>
            {issue.dueDate ? <span className="text-xs text-muted-foreground">{issue.dueDate}</span> : null}
          </RowItem>
        ))}
      </RowList>
    </section>
  )
}
