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
import { StarIcon } from 'lucide-react'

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
    <Box sx={{ px: 3, pt: 2, borderBottom: 1, borderColor: 'divider', position: 'sticky', top: 0, bgcolor: 'background.default', zIndex: 1 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
        <ProjectAvatar name={project.name} color={project.color} size={32} />
        <Typography component="h1" noWrap variant="h6" sx={{ fontWeight: 400 }}>{project.name}</Typography>
        <IconButton small icon={StarIcon} filled={project.starred} label={project.starred ? t('prj.unstar') : t('prj.star')} onClick={() => void act(() => projectsApi.star(project.id, !project.starred))} />
        <Box sx={{ flex: 1 }} />
        {actions}
      </Box>
      <Tabs value={active} onChange={(_event, id: string) => goTo(`${base}/${id}`)} variant="scrollable" sx={{ minHeight: 44 }}>
        {tabs.map((tab) => <Tab key={tab.id} value={tab.id} label={tab.label} sx={{ minHeight: 44 }} />)}
      </Tabs>
    </Box>
  )
}
