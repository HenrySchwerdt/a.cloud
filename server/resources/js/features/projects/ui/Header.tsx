import Box from '@mui/material/Box'
import Tab from '@mui/material/Tab'
import Tabs from '@mui/material/Tabs'
import Typography from '@mui/material/Typography'
import { usePage } from '@inertiajs/react'
import { IconButton } from '@/ui/Button'
import { projectsApi } from '../data/projectsApi'
import { act } from '../model/act'
import { goTo } from '../model/nav'
import { useScope } from '../state/context'
import { ProjectAvatar } from './ProjectAvatar'

export function Header({ actions }: { actions?: React.ReactNode }) {
  const { project, t } = useScope()
  const { url } = usePage()
  const path = new URL(url, 'http://local').pathname
  const base = `/projects/${project.key}`
  const tabs = [
    ...(project.kind === 'scrum' ? [{ id: 'backlog', label: t('prj.tab.backlog') }] : []),
    { id: 'board', label: project.kind === 'scrum' ? t('prj.tab.sprint') : t('prj.tab.board') },
    { id: 'issues', label: t('prj.tab.issues') },
    { id: 'roadmap', label: t('prj.tab.roadmap') },
    { id: 'reports', label: t('prj.tab.reports') },
    { id: 'settings', label: t('prj.tab.settings') },
  ]
  const active = tabs.find((tab) => path.startsWith(`${base}/${tab.id}`))?.id ?? false
  return (
    <Box component="header" sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 3, height: 48, flex: 'none', borderBottom: 1, borderColor: 'divider', position: 'sticky', top: 0, bgcolor: 'background.paper', zIndex: 3 }}>
      <ProjectAvatar name={project.name} color={project.color} size={20} />
      <Typography component="h1" noWrap sx={{ fontSize: 14, fontWeight: 600, flex: 'none', maxWidth: 240 }}>{project.name}</Typography>
      <IconButton small icon="star" filled={project.starred} label={project.starred ? t('prj.unstar') : t('prj.star')} onClick={() => void act(() => projectsApi.star(project.id, !project.starred))} />
      <Tabs value={active} onChange={(_event, id: string) => goTo(`${base}/${id}`)} variant="scrollable" scrollButtons={false} sx={{ ml: 2, flex: 1, minWidth: 0, minHeight: 48, alignSelf: 'stretch', '& .MuiTabs-flexContainer': { height: '100%' } }}>
        {tabs.map((tab) => <Tab key={tab.id} value={tab.id} label={tab.label} sx={{ minHeight: 48 }} />)}
      </Tabs>
      {actions}
    </Box>
  )
}
