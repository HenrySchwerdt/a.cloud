import type { LiveTile } from '@/ui/hooks/liveSnapshot'
import { Avatar } from '@/ui/Avatar'
import { IconButton } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import { useMediaQuery } from '@/ui/hooks/useMediaQuery'
import { ResizablePane } from '@/ui/ResizablePane'
import { PANEL } from './panel'
import { useMeetT } from './messages'
import { HandIcon, MicIcon, MicOffIcon, PinIcon, PinOffIcon, Volume2Icon, XIcon } from 'lucide-react'

type Props = {
  tiles: LiveTile[]
  pinnedId?: string | null
  onPin?: (identity: string) => void
  onClose: () => void
}

export function PeoplePanel({ tiles, pinnedId = null, onPin, onClose }: Props) {
  const t = useMeetT()
  const narrow = useMediaQuery('(max-width: 767px)')
  return (
    <ResizablePane storageKey="meet-panel" side="right" defaultWidth={360} minWidth={280} maxWidth={540} disabled={narrow} className={PANEL} aria-label={t('meet.people')}>
      <div className="flex items-center justify-between px-4 py-3 text-base font-medium">
        <span>{t.plural('meet.participants.count', tiles.length)}</span>
        <IconButton icon={XIcon} label={t('meet.participants.close')} onClick={onClose} />
      </div>
      <ul className="overflow-y-auto px-2 pb-3">
        {tiles.map((tile) => {
          const pinned = tile.identity === pinnedId
          const speaking = tile.speaking && tile.micOn
          return (
            <li key={tile.identity} className="flex items-center gap-2.5 rounded-md p-2 hover:bg-accent/60">
              <span className={speaking ? 'inline-flex rounded-full ring-2 ring-primary' : 'inline-flex'}>
                <Avatar name={tile.name} id={tile.identity.length} size={34} />
              </span>
              <span className="min-w-0 flex-1 truncate text-sm">{tile.isLocal ? t('meet.youName', { name: tile.name }) : tile.name}</span>
              {tile.handRaised ? <Icon icon={HandIcon} size={18} className="text-primary" /> : null}
              {onPin ? (
                <IconButton icon={pinned ? PinOffIcon : PinIcon} label={pinned ? t('meet.unpin') : t('meet.pin')} small onClick={() => onPin(tile.identity)} />
              ) : null}
              <Icon
                icon={!tile.micOn ? MicOffIcon : speaking ? Volume2Icon : MicIcon}
                size={18}
                className={!tile.micOn ? 'text-destructive' : speaking ? 'text-primary' : 'text-muted-foreground'}
              />
            </li>
          )
        })}
      </ul>
    </ResizablePane>
  )
}
