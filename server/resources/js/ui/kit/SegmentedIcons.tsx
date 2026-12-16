import type { ReactElement } from 'react'
import type { LucideIcon } from '../Icon'
import { ToolbarButton } from './ToolbarButton'

export type SegmentItem = { id: string; icon: LucideIcon | ReactElement; label: string; shortcut?: string; selected: boolean; disabled?: boolean }

type Props = { items: readonly SegmentItem[]; onPick: (id: string) => void; label: string }

export function SegmentedIcons({ items, onPick, label }: Props) {
  return (
    <div role="group" aria-label={label} className="inline-flex gap-0.5 rounded-md bg-muted p-0.5">
      {items.map((item) => (
        <ToolbarButton key={item.id} icon={item.icon} label={item.label} shortcut={item.shortcut} pressed={item.selected} disabled={item.disabled} onClick={() => onPick(item.id)} />
      ))}
    </div>
  )
}
