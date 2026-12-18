import { CopyIcon, LayoutGridIcon, UserRoundIcon, UsersRoundIcon } from 'lucide-react'
import type { RoomView } from '@/types/api'
import { IconButton } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import { StatusChip } from '@/ui/kit'
import { copyLink } from '@/ui/hooks/clipboard'
import { notify } from '@/ui/hooks/snackbar'
import { useCallTimer } from '@/ui/hooks/useCallTimer'
import type { StageLayout } from './layout'
import { useMeetT } from './messages'

type Props = {
  room: RoomView
  connectedAt: number | null
  peopleCount: number
  layout: StageLayout
  onLayout: () => void
  onPeople: () => void
}

export function CallTopBar({ room, connectedAt, peopleCount, layout, onLayout, onPeople }: Props) {
  const t = useMeetT()
  const elapsed = useCallTimer(connectedAt)
  const copy = async () => {
    if (await copyLink(room.link)) notify(t('meet.linkCopied'))
  }
  return (
    <header className="flex h-12 shrink-0 items-center justify-between gap-3 px-4 pt-1">
      <div className="flex min-w-0 items-center gap-2.5">
        <StatusChip tone={connectedAt !== null ? 'success' : 'neutral'} label={connectedAt !== null ? elapsed : t('meet.live')} />
        <span className="truncate text-sm font-semibold">{room.title || room.code}</span>
        <IconButton icon={CopyIcon} label={t('meet.copyLink')} small onClick={() => void copy()} />
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        <span className="inline-flex items-center gap-1 rounded-full bg-sidebar px-2.5 py-1 text-xs font-medium text-muted-foreground tabular-nums max-sm:hidden">
          <Icon icon={UsersRoundIcon} size={14} />
          {peopleCount}
        </span>
        <IconButton
          icon={layout === 'grid' ? UserRoundIcon : LayoutGridIcon}
          label={layout === 'grid' ? t('meet.layout.speaker') : t('meet.layout.grid')}
          small
          onClick={onLayout}
        />
        <IconButton icon={UsersRoundIcon} label={t('meet.people')} small className="sm:hidden" onClick={onPeople} />
      </div>
    </header>
  )
}
