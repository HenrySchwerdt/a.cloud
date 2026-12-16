import { Suspense, lazy, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import Box from '@mui/material/Box'
import type { IssueDetailView, IssueFilterView, ProjectConfigView, ProjectView } from '@/types/api'
import { Skeleton } from '@/ui/Skeleton'
import { NAV_SLOT, useSlot } from '@/ui/hooks/slot'
import { useHotkeys } from '@/ui/hooks/useHotkeys'
import { goTo } from '../model/nav'
import { openCreate, useCreateRequest } from '../state/create'
import { ScopeProvider } from '../state/context'
import { CommandMenu } from './CommandMenu'
import { CreateIssueDialog } from './CreateIssueDialog'
import { Nav } from './Nav'

const IssuePanel = lazy(() => import('./IssuePanel').then((module) => ({ default: module.IssuePanel })))

type Props = {
  projects: ProjectView[]
  filters: IssueFilterView[]
  project?: ProjectView
  config?: ProjectConfigView
  issue?: IssueDetailView | null
  children: ReactNode
}

export function Frame({ projects, filters, project, config, issue, children }: Props) {
  const navSlot = useSlot(NAV_SLOT)
  const request = useCreateRequest()
  const [commands, setCommands] = useState(false)
  useHotkeys((event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return
    if (event.key === 'c') {
      event.preventDefault()
      openCreate({ project: project?.id ?? null })
    } else if (event.key === '/') {
      event.preventDefault()
      goTo('/projects/search')
    } else if (event.key === '.') {
      event.preventDefault()
      setCommands(true)
    }
  })
  const scoped = project && config
  const body = (
    <Box sx={{ display: 'flex', height: '100%', minHeight: 0 }}>
      <Box sx={{ flex: 1, minWidth: 0, overflowY: 'auto' }}>{children}</Box>
      {scoped && issue ? (
        <Box component="aside" aria-label={issue.issue.key} sx={{ width: { xs: '100%', lg: 520 }, flex: 'none', borderLeft: 1, borderColor: 'divider', overflowY: 'auto', bgcolor: 'background.paper', position: { xs: 'absolute', lg: 'static' }, inset: 0, zIndex: 2 }}>
          <Suspense fallback={<Box sx={{ p: 3 }}><Skeleton height={28} /></Box>}>
            <IssuePanel key={issue.issue.id} detail={issue} panel />
          </Suspense>
        </Box>
      ) : null}
    </Box>
  )
  return (
    <>
      {navSlot ? createPortal(<Nav projects={projects} filters={filters} />, navSlot) : null}
      {scoped ? <ScopeProvider project={project} config={config}>{body}</ScopeProvider> : body}
      {request ? <CreateIssueDialog request={request} projects={projects} current={project ?? null} config={config ?? null} /> : null}
      {commands ? <CommandMenu projects={projects} onClose={() => setCommands(false)} /> : null}
    </>
  )
}
