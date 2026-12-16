import type { LiveTile } from '@/ui/hooks/liveSnapshot'
import { Avatar } from '@/ui/Avatar'
import { IconButton } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import { useMeetT } from './messages'
import styles from './call.module.css'

export function PeoplePanel({ tiles, onClose }: { tiles: LiveTile[]; onClose: () => void }) {
  const t = useMeetT()
  return (
    <aside className={styles.panel} aria-label={t('meet.people')}>
      <div className={styles.panelHead}>
        <span>{t.plural('meet.participants.count', tiles.length)}</span>
        <IconButton icon="close" label={t('meet.participants.close')} onClick={onClose} />
      </div>
      <ul className={styles.panelList}>
        {tiles.map((tile) => (
          <li key={tile.identity} className={styles.person}>
            <Avatar name={tile.name} id={tile.identity.length} size={36} />
            <span className={styles.personName}>{tile.isLocal ? t('meet.youName', { name: tile.name }) : tile.name}</span>
            {tile.handRaised ? <Icon name="front_hand" size={20} /> : null}
            <Icon name={tile.micOn ? 'mic' : 'mic_off'} size={20} />
          </li>
        ))}
      </ul>
    </aside>
  )
}
