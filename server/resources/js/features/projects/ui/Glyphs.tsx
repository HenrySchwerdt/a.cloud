import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { Avatar } from '@/ui/Avatar'
import { Tooltip } from '@/ui/kit'
import type { IssueTypeView } from '@/types/api'
import { useProjectsT } from '../messages'
import { priorityMeta } from '../model/meta'
import { Icon, type LucideIcon } from '@/ui/Icon'
import { BookmarkIcon, BugIcon, CircleCheckBigIcon, CornerDownRightIcon, FlagIcon, ListChecksIcon, RocketIcon, UserIcon, ZapIcon } from 'lucide-react'

const TYPE_ICONS: Readonly<Record<string, LucideIcon>> = { bolt: ZapIcon, bookmark: BookmarkIcon, task_alt: CircleCheckBigIcon, bug_report: BugIcon, subdirectory_arrow_right: CornerDownRightIcon, flag: FlagIcon, rocket_launch: RocketIcon, checklist: ListChecksIcon }

function iconName(name: string): LucideIcon {
  return Object.hasOwn(TYPE_ICONS, name) ? TYPE_ICONS[name] : CircleCheckBigIcon
}

export function TypeIcon({ type, size = 18 }: { type: IssueTypeView | undefined; size?: number }) {
  return (
    <Tooltip label={type?.name ?? ''}>
      <Box component="span" sx={{ display: 'inline-flex', width: size + 2, height: size + 2, borderRadius: '4px', bgcolor: type?.color ?? '#1a73e8', color: '#fff', alignItems: 'center', justifyContent: 'center', flex: 'none' }}>
        <Icon icon={iconName(type?.icon ?? '')} size={size - 4} />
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
        <Icon icon={meta.icon} size={20} />
      </Box>
    </Tooltip>
  )
}

export function Person({ name, id, size = 24, showName = false }: { name: string | null; id: number | null; size?: number; showName?: boolean }) {
  const t = useProjectsT()
  const label = name ?? t('prj.unassigned')
  return (
    <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
      {name ? <Avatar name={name} id={id ?? 0} size={size} /> : <Box sx={{ width: size, height: size, borderRadius: '50%', border: '1px dashed', borderColor: 'divider', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', color: 'text.secondary' }}><Icon icon={UserIcon} size={size - 8} /></Box>}
      {showName ? <Typography noWrap sx={{ fontSize: 14 }}>{label}</Typography> : null}
    </Box>
  )
}

export function IssueKey({ value, resolved }: { value: string; resolved?: boolean }) {
  return <Typography component="span" sx={{ fontSize: 12, fontWeight: 500, color: 'text.secondary', whiteSpace: 'nowrap', textDecoration: resolved ? 'line-through' : 'none' }}>{value}</Typography>
}
