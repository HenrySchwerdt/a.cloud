import type { CSSProperties } from 'react'
import type { LiveTile } from '@/ui/hooks/liveSnapshot'
import { VideoTrack } from '@/ui/MediaTrack'
import { Tile } from './Tile'
import type { MeetTranslator } from './messages'
import styles from './call.module.css'

export function columnsFor(count: number): number {
  if (count <= 2) return Math.max(count, 1)
  if (count <= 4) return 2
  if (count <= 9) return 3
  return 4
}

export function Stage({ tiles, t }: { tiles: LiveTile[]; t: MeetTranslator }) {
  const presenter = tiles.find((tile) => tile.screen !== null)
  if (presenter?.screen) {
    const name = presenter.isLocal ? t('meet.you') : presenter.name
    return (
      <div className={styles.presentation}>
        <div className={styles.presented}>
          <VideoTrack track={presenter.screen} contain label={t('meet.presenting', { name })} />
          <span className={styles.label}>{t('meet.presenting', { name })}</span>
        </div>
        <div className={styles.strip}>
          {tiles.map((tile) => (
            <Tile key={tile.identity} tile={tile} className={styles.stripTile} />
          ))}
        </div>
      </div>
    )
  }
  const style: CSSProperties & Record<'--columns', number> = { '--columns': columnsFor(tiles.length) }
  return (
    <div className={styles.grid} style={style}>
      {tiles.map((tile) => (
        <Tile key={tile.identity} tile={tile} />
      ))}
    </div>
  )
}
