import type { ReactNode } from 'react'
import { usePage } from '@inertiajs/react'
import { IconButton } from '@/ui/Button'
import { TabLinks } from '@/ui/kit'
import { projectsApi } from '../data/projectsApi'
import { act } from '../model/act'
import { useScope } from '../state/context'
import { ProjectAvatar } from './ProjectAvatar'
import { StarIcon } from 'lucide-react'

export function Header({ actions }: { actions?: ReactNode }) {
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
    { id: 'releases', label: t('prj.tab.releases') },
    { id: 'settings', label: t('prj.tab.settings') },
  ].map((tab) => ({ ...tab, href: `${base}/${tab.id}` }))
  const active = tabs.find((tab) => path.startsWith(tab.href))?.id ?? null
  return (
    <div className="sticky top-0 z-10 flex h-toolbar shrink-0 items-center gap-3 border-b border-border bg-background px-6">
      <ProjectAvatar name={project.name} color={project.color} size={20} />
      <h1 className="truncate text-base font-semibold">{project.name}</h1>
      <IconButton small icon={StarIcon} filled={project.starred} label={project.starred ? t('prj.unstar') : t('prj.star')} onClick={() => void act(() => projectsApi.star(project.id, !project.starred))} />
      <div className="mx-1 h-4 w-px bg-border" />
      <TabLinks tabs={tabs} active={active} label={project.name} />
      <div className="ml-auto flex shrink-0 items-center gap-2">{actions}</div>
    </div>
  )
}
