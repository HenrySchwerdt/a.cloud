import type { LiveTile } from '@/ui/hooks/liveSnapshot'
import { Avatar } from '@/ui/Avatar'
import { IconButton } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import { PANEL } from './panel'
import { useMeetT } from './messages'
import { HandIcon, MicIcon, MicOffIcon, XIcon } from 'lucide-react'

export function PeoplePanel({ tiles, onClose }: { tiles: LiveTile[]; onClose: () => void }) {
  const t = useMeetT()
  return (
    <aside className={PANEL} aria-label={t('meet.people')}>
      <div className="flex items-center justify-between px-4 py-3 text-base">
        <span>{t.plural('meet.participants.count', tiles.length)}</span>
        <IconButton icon={XIcon} label={t('meet.participants.close')} onClick={onClose} />
      </div>
      <ul className="overflow-y-auto px-2 pb-3">
        {tiles.map((tile) => (
          <li key={tile.identity} className="flex items-center gap-3 rounded-sm p-2">
            <Avatar name={tile.name} id={tile.identity.length} size={36} />
            <span className="min-w-0 flex-1 truncate">{tile.isLocal ? t('meet.youName', { name: tile.name }) : tile.name}</span>
            {tile.handRaised ? <Icon icon={HandIcon} size={20} /> : null}
            <Icon icon={tile.micOn ? MicIcon : MicOffIcon} size={20} />
          </li>
        ))}
      </ul>
    </aside>
  )
}
