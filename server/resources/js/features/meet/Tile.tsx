import { Avatar } from '@/ui/Avatar'
import { Icon } from '@/ui/Icon'
import { VideoTrack } from '@/ui/MediaTrack'
import type { LiveTile } from '@/ui/hooks/liveSnapshot'
import { useMeetT } from './messages'
import styles from './call.module.css'
import { HandIcon, MicOffIcon } from 'lucide-react'

export function Tile({ tile, className }: { tile: LiveTile; className?: string }) {
  const t = useMeetT()
  const name = tile.isLocal ? t('meet.youName', { name: tile.name }) : tile.name
  return (
    <div className={`${styles.tile} ${className ?? ''}`} data-speaking={tile.speaking && tile.micOn}>
      {tile.camOn && tile.camera ? <VideoTrack track={tile.camera} mirror={tile.isLocal} label={name} /> : <Avatar name={tile.name} id={tile.identity.length} size={96} />}
      {tile.handRaised ? (
        <span className={styles.badge} role="img" aria-label={t('meet.handRaised')}>
          <Icon icon={HandIcon} size={20} />
        </span>
      ) : null}
      <span className={styles.label}>
        {tile.micOn ? null : <Icon icon={MicOffIcon} size={16} />}
        <span className={styles.labelName}>{name}</span>
      </span>
    </div>
  )
}
