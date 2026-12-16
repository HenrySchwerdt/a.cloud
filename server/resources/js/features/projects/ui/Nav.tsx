import { useState } from 'react'
import { usePage } from '@inertiajs/react'
import Box from '@mui/material/Box'
import List from '@mui/material/List'
import Typography from '@mui/material/Typography'
import type { IssueFilterView, ProjectView } from '@/types/api'
import { IconButton } from '@/ui/Button'
import { useProjectsT } from '../messages'
import { NavRow } from './NavRow'
import { ProjectAvatar } from './ProjectAvatar'
import { ProjectDialog } from './ProjectDialog'
import { Icon, type LucideIcon } from '@/ui/Icon'
import { BellIcon, CircleCheckBigIcon, FolderOpenIcon, FunnelIcon, PlusIcon, SearchIcon } from 'lucide-react'

function Heading({ title, action }: { title: string; action?: React.ReactNode }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', px: 2, mt: 2, mb: 0.5, minHeight: 28 }}>
      <Typography component="h2" sx={{ flex: 1, fontSize: 12, fontWeight: 500, letterSpacing: '0.3px', color: 'text.secondary', textTransform: 'uppercase' }}>{title}</Typography>
      {action}
    </Box>
  )
}

export function projectHome(project: ProjectView): string {
  return `/projects/${project.key}/${project.kind === 'scrum' ? 'backlog' : 'board'}`
}

export function Nav({ projects, filters }: { projects: ProjectView[]; filters: IssueFilterView[] }) {
  const t = useProjectsT()
  const { url } = usePage()
  const [creating, setCreating] = useState(false)
  const path = new URL(url, 'http://local').pathname
  const icon = (name: LucideIcon) => <Icon icon={name} size={20} />
  const starred = projects.filter((project) => project.starred)
  const row = (project: ProjectView) => (
    <NavRow key={project.id} icon={<ProjectAvatar name={project.name} color={project.color} size={20} />} label={project.name} href={projectHome(project)} active={path.startsWith(`/projects/${project.key}/`)} />
  )
  return (
    <Box component="nav" aria-label={t('prj.nav.label')} sx={{ py: 1, overflowY: 'auto' }}>
      <List disablePadding>
        <NavRow icon={icon(CircleCheckBigIcon)} label={t('prj.nav.work')} href="/projects" active={path === '/projects'} />
        <NavRow icon={icon(BellIcon)} label={t('prj.nav.notifications')} href="/projects/notifications" active={path === '/projects/notifications'} />
      </List>
      <Heading title={t('prj.nav.projects')} action={<IconButton small icon={PlusIcon} label={t('prj.project.create')} onClick={() => setCreating(true)} />} />
      <List disablePadding>
        {starred.length > 0 ? starred.map(row) : projects.slice(0, 6).map(row)}
        <NavRow icon={icon(FolderOpenIcon)} label={t('prj.nav.allProjects')} href="/projects/directory" active={path === '/projects/directory'} />
      </List>
      <Heading title={t('prj.nav.filters')} />
      <List disablePadding>
        <NavRow icon={icon(SearchIcon)} label={t('prj.nav.search')} href="/projects/search" active={path === '/projects/search' && !url.includes('q=')} />
        {filters.map((filter) => (
          <NavRow key={filter.id} icon={icon(FunnelIcon)} label={filter.name} href={`/projects/search?q=${encodeURIComponent(filter.query)}`} active={url.includes(`q=${encodeURIComponent(filter.query)}`)} />
        ))}
      </List>
      {creating ? <ProjectDialog onClose={() => setCreating(false)} /> : null}
    </Box>
  )
}
