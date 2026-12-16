import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import type { LucideIcon } from '../Icon'
import { tokens } from '../theme/tokens'
import { ToolbarButton } from './ToolbarButton'

export type SegmentItem = { id: string; icon: LucideIcon | ReactElement; label: string; shortcut?: string; selected: boolean; disabled?: boolean }

type Props = { items: readonly SegmentItem[]; onPick: (id: string) => void; label: string }

export function SegmentedIcons({ items, onPick, label }: Props) {
  return (
    <Box role="group" aria-label={label} sx={{ display: 'inline-flex', gap: '2px', p: '2px', borderRadius: `${tokens.radius.control + 2}px`, bgcolor: 'surfaceContainer' }}>
      {items.map((item) => (
        <ToolbarButton key={item.id} icon={item.icon} label={item.label} shortcut={item.shortcut} pressed={item.selected} disabled={item.disabled} onClick={() => onPick(item.id)} />
      ))}
    </Box>
  )
}
