import { useT } from '@/i18n'
import { Frame } from '@/ui/Box'
import { IconButton } from '@/ui/Button'
import { Menu, type MenuEntry } from '@/ui/Menu'
import { actionIcon, actionLabel } from './entryMenu'
import type { ActionId } from './entryActions'
import { EllipsisVerticalIcon, XIcon } from 'lucide-react'

const BAR_ACTIONS: readonly ActionId[] = ['share', 'download', 'move', 'star', 'unstar', 'restore', 'trash', 'purge']

type Props = {
  count: number
  actions: readonly ActionId[]
  onClear: () => void
  onRun: (action: ActionId) => void
  overflow: MenuEntry[]
}

export function SelectionBar({ count, actions, onClear, onRun, overflow }: Props) {
  const t = useT()
  const visible = BAR_ACTIONS.filter((action) => actions.includes(action))
  return (
    <Frame role="toolbar" aria-label={t('files.selectionBar')} className="flex h-9 w-fit max-w-full items-center gap-0.5 bg-selected pr-2 pl-0.5 text-selected-foreground">
      <IconButton small icon={XIcon} label={t('files.clearSelection')} onClick={onClear} />
      <span role="status" className="mr-1 text-sm font-medium whitespace-nowrap">
        {t.plural('files.selected', count)}
      </span>
      <span aria-hidden="true" className="mx-1 h-5 w-px bg-border" />
      {visible.map((action) => (
        <IconButton small key={action} icon={actionIcon(action)} filled={action === 'unstar'} label={actionLabel(t, action)} onClick={() => onRun(action)} />
      ))}
      {overflow.length > 0 ? <Menu align="end" trigger={<IconButton small icon={EllipsisVerticalIcon} label={t('files.moreActions')} />} entries={overflow} /> : null}
    </Frame>
  )
}
