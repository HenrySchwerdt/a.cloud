import type { LiveTile } from '@/ui/hooks/liveSnapshot'
import { Avatar } from '@/ui/Avatar'
import { IconButton } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import { useMeetT } from './messages'
import styles from './call.module.css'
import { HandIcon, MicIcon, MicOffIcon, XIcon } from 'lucide-react'

export function PeoplePanel({ tiles, onClose }: { tiles: LiveTile[]; onClose: () => void }) {
  const t = useMeetT()
  return (
    <aside className={styles.panel} aria-label={t('meet.people')}>
      <div className={styles.panelHead}>
        <span>{t.plural('meet.participants.count', tiles.length)}</span>
        <IconButton icon={XIcon} label={t('meet.participants.close')} onClick={onClose} />
      </div>
      <ul className={styles.panelList}>
        {tiles.map((tile) => (
          <li key={tile.identity} className={styles.person}>
            <Avatar name={tile.name} id={tile.identity.length} size={36} />
            <span className={styles.personName}>{tile.isLocal ? t('meet.youName', { name: tile.name }) : tile.name}</span>
            {tile.handRaised ? <Icon icon={HandIcon} size={20} /> : null}
            <Icon icon={tile.micOn ? MicIcon : MicOffIcon} size={20} />
          </li>
        ))}
      </ul>
    </aside>
  )
}
