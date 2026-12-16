import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { Avatar } from '@/ui/Avatar'
import { Tooltip } from '@/ui/kit'
import type { IssueTypeView } from '@/types/api'
import { useProjectsT } from '../messages'
import { choose } from '../model/choose'
import { priorityMeta } from '../model/meta'
import { ProjectsIcon, type ProjectsIconName } from './icons'

const TYPE_ICONS = ['bolt', 'bookmark', 'task_alt', 'bug_report', 'subdirectory_arrow_right', 'flag', 'rocket_launch', 'checklist'] as const

function iconName(name: string): ProjectsIconName {
  return choose(TYPE_ICONS, name) ?? 'task_alt'
}

export function TypeIcon({ type, size = 18 }: { type: IssueTypeView | undefined; size?: number }) {
  return (
    <Tooltip label={type?.name ?? ''}>
      <Box component="span" sx={{ display: 'inline-flex', width: size + 2, height: size + 2, borderRadius: '4px', bgcolor: type?.color ?? '#1a73e8', color: '#fff', alignItems: 'center', justifyContent: 'center', flex: 'none' }}>
        <ProjectsIcon name={iconName(type?.icon ?? '')} size={size - 4} />
      </Box>
    </Tooltip>
  )
}

export function PriorityIcon({ value }: { value: number }) {
  const t = useProjectsT()
  const meta = priorityMeta(value)
  return (
    <Tooltip label={t(meta.key)}>
      <Box component="span" sx={{ display: 'inline-flex', color: meta.color }}>
        <ProjectsIcon name={meta.icon} size={20} />
      </Box>
    </Tooltip>
  )
}

export function Person({ name, id, size = 24, showName = false }: { name: string | null; id: number | null; size?: number; showName?: boolean }) {
  const t = useProjectsT()
  const label = name ?? t('prj.unassigned')
  return (
    <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
      {name ? <Avatar name={name} id={id ?? 0} size={size} /> : <Box sx={{ width: size, height: size, borderRadius: '50%', border: '1px dashed', borderColor: 'divider', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', color: 'text.secondary' }}><ProjectsIcon name="person" size={size - 8} /></Box>}
      {showName ? <Typography noWrap sx={{ fontSize: 14 }}>{label}</Typography> : null}
    </Box>
  )
}

export function IssueKey({ value, resolved }: { value: string; resolved?: boolean }) {
  return <Typography component="span" sx={{ fontSize: 12, fontWeight: 500, color: 'text.secondary', whiteSpace: 'nowrap', textDecoration: resolved ? 'line-through' : 'none' }}>{value}</Typography>
}
