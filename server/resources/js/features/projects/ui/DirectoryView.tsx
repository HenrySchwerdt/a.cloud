import { useState } from 'react'
import { router } from '@inertiajs/react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import type { ProjectView } from '@/types/api'
import { Button, IconButton } from '@/ui/Button'
import { EmptyState } from '@/ui/EmptyState'
import { Switch } from '@/ui/Fields'
import { StatusChip, SearchInput, Pressable } from '@/ui/kit'
import { Icon } from '@/ui/Icon'
import { projectsApi } from '../data/projectsApi'
import { useProjectsT } from '../messages'
import { act } from '../model/act'
import { projectHome } from './Nav'
import { ProjectAvatar } from './ProjectAvatar'
import { ProjectDialog } from './ProjectDialog'
import { FolderIcon, PlusIcon, SearchIcon, StarIcon } from 'lucide-react'

export function DirectoryView({ projects, query, archived }: { projects: ProjectView[]; query: string; archived: boolean }) {
  const t = useProjectsT()
  const [creating, setCreating] = useState(false)
  const visit = (q: string, withArchived: boolean) => router.visit(`/projects/directory?${new URLSearchParams({ ...(q ? { q } : {}), ...(withArchived ? { archived: 'true' } : {}) })}`, { preserveState: true, replace: true })
  return (
    <Box sx={{ p: 3, display: 'grid', gap: 2, maxWidth: 1000 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
        <Typography component="h1" variant="h5" sx={{ flex: 1, fontWeight: 400 }}>{t('prj.nav.projects')}</Typography>
        <Switch label={t('prj.directory.archived')} checked={archived} onChange={(on) => visit(query, on)} />
        <Button variant="filled" icon={PlusIcon} onClick={() => setCreating(true)}>{t('prj.project.create')}</Button>
      </Box>
      <Box component="form" key={query} onSubmit={(event) => { event.preventDefault(); visit(String(new FormData(event.currentTarget).get('q') ?? ''), archived) }} sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 2, height: 44, borderRadius: 2, bgcolor: 'action.hover', maxWidth: 480 }}>
        <Icon icon={SearchIcon} size={20} />
        <SearchInput name="q" defaultValue={query} placeholder={t('prj.directory.search')} inputProps={{ 'aria-label': t('prj.directory.search') }} />
      </Box>
      {projects.length === 0 ? (
        <EmptyState icon={FolderIcon} title={t('prj.directory.empty')} body={t('prj.directory.emptyBody')} action={<Button variant="filled" icon={PlusIcon} onClick={() => setCreating(true)}>{t('prj.project.create')}</Button>} />
      ) : (
        <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 2, overflow: 'hidden', bgcolor: 'background.paper' }}>
          {projects.map((project) => (
            <Box key={project.id} sx={{ display: 'flex', alignItems: 'center', gap: 2, px: 2, minHeight: 64, borderTop: 1, borderColor: 'divider', '&:first-of-type': { borderTop: 0 } }}>
              <ProjectAvatar name={project.name} color={project.color} size={36} />
              <Pressable href={projectHome(project)} sx={{ flex: 1, minWidth: 0, display: 'block', textAlign: 'left' }}>
                <Typography noWrap sx={{ fontSize: 15, fontWeight: 500 }}>{project.name}</Typography>
                <Typography noWrap sx={{ fontSize: 13, color: 'text.secondary' }}>{project.key} · {t.by(`prj.kind.${project.kind}`)} · {project.leadName ?? t('prj.unassigned')}</Typography>
              </Pressable>
              {project.archived ? <StatusChip label={t('prj.project.archived')} /> : null}
              <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>{t.plural('prj.directory.open', project.openIssues)}</Typography>
              <IconButton icon={StarIcon} filled={project.starred} label={project.starred ? t('prj.unstar') : t('prj.star')} onClick={() => void act(() => projectsApi.star(project.id, !project.starred))} />
            </Box>
          ))}
        </Box>
      )}
      {creating ? <ProjectDialog onClose={() => setCreating(false)} /> : null}
    </Box>
  )
}
