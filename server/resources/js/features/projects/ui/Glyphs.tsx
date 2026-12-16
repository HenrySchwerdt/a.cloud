import type { ReactNode } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { Avatar } from '@/ui/Avatar'
import { Tooltip } from '@/ui/kit'
import type { IssueTypeView } from '@/types/api'
import { useProjectsT } from '../messages'
import { choose } from '../model/choose'
import { priorityMeta, prioritySignal, typeSignal } from '../model/meta'
import { signalPath, type Signal } from '@/ui/theme/signal'
import { Icon, type IconName } from '@/ui/Icon'

const TYPE_ICONS = ['bolt', 'bookmark', 'task_alt', 'bug_report', 'subdirectory_arrow_right', 'flag', 'rocket_launch', 'checklist'] as const

function iconName(name: string): IconName {
  return choose(TYPE_ICONS, name) ?? 'task_alt'
}

export function TypeIcon({ type, size = 16 }: { type: IssueTypeView | undefined; size?: number }) {
  return (
    <Tooltip label={type?.name ?? ''}>
      <Box component="span" aria-label={type?.name} role={type ? 'img' : undefined} sx={{ display: 'inline-flex', color: signalPath(typeSignal(type)), flex: 'none' }}>
        <Icon name={iconName(type?.icon ?? '')} size={size} />
      </Box>
    </Tooltip>
  )
}

export function StatusDot({ signal, size = 8 }: { signal: Signal; size?: number }) {
  return <Box component="span" sx={{ width: size, height: size, borderRadius: '50%', flex: 'none', bgcolor: signalPath(signal) }} />
}

export function Badge({ children, dot }: { children: ReactNode; dot?: Signal }) {
  return (
    <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, height: 20, px: 0.75, borderRadius: 1, bgcolor: 'surfaceContainer', color: 'text.secondary', fontSize: 12, fontWeight: 500, lineHeight: '16px', whiteSpace: 'nowrap', flex: 'none' }}>
      {dot ? <StatusDot signal={dot} size={6} /> : null}
      {children}
    </Box>
  )
}

export function PriorityIcon({ value, framed }: { value: number; framed?: boolean }) {
  const t = useProjectsT()
  const meta = priorityMeta(value)
  return (
    <Tooltip label={t(meta.key)}>
      <Box component="span" aria-label={t(meta.key)} role="img" sx={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flex: 'none', color: signalPath(prioritySignal(value)), ...(framed && { width: 20, height: 20, borderRadius: 1, bgcolor: 'surfaceContainer' }) }}>
        <Icon name={meta.icon} size={16} />
      </Box>
    </Tooltip>
  )
}

export function Person({ name, id, size = 24, showName = false }: { name: string | null; id: number | null; size?: number; showName?: boolean }) {
  const t = useProjectsT()
  const label = name ?? t('prj.unassigned')
  return (
    <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
      {name ? <Avatar name={name} id={id ?? 0} size={size} /> : <Box sx={{ width: size, height: size, borderRadius: '50%', border: '1px dashed', borderColor: 'divider', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', color: 'text.secondary' }}><Icon name="person" size={Math.max(size - 8, 12)} /></Box>}
      {showName ? <Typography noWrap sx={{ fontSize: 13 }}>{label}</Typography> : null}
    </Box>
  )
}

export function IssueKey({ value, resolved }: { value: string; resolved?: boolean }) {
  return <Typography component="span" sx={{ fontSize: 12, fontWeight: 500, color: 'text.secondary', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums', textDecoration: resolved ? 'line-through' : 'none' }}>{value}</Typography>
}
