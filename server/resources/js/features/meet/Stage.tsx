import type { LiveTile } from '@/ui/hooks/liveSnapshot'
import { VideoTrack } from '@/ui/MediaTrack'
import { useIsPhone } from '@/ui/hooks/useMediaQuery'
import { featuredTile, otherTiles, type StageLayout } from './layout'
import { LABEL, Tile } from './Tile'
import type { MeetTranslator } from './messages'

export function columnsFor(count: number): number {
  if (count <= 2) return Math.max(count, 1)
  if (count <= 4) return 2
  if (count <= 9) return 3
  return 4
}

export function Stage({ tiles, t, layout = 'grid' }: { tiles: LiveTile[]; t: MeetTranslator; layout?: StageLayout }) {
  const phone = useIsPhone()
  const presenter = tiles.find((tile) => tile.screen !== null)
  if (presenter?.screen) {
    const name = presenter.isLocal ? t('meet.you') : presenter.name
    return (
      <div className="flex min-w-0 flex-1 gap-3 max-md:flex-col">
        <div className="relative min-w-0 flex-1 overflow-hidden rounded-md bg-sidebar">
          <VideoTrack track={presenter.screen} contain label={t('meet.presenting', { name })} />
          <span className={LABEL}>{t('meet.presenting', { name })}</span>
        </div>
        <div className="flex w-56 flex-col gap-3 overflow-y-auto max-md:w-auto max-md:flex-row">
          {tiles.map((tile) => (
            <Tile key={tile.identity} tile={tile} className="aspect-video flex-none max-md:w-40" />
          ))}
        </div>
      </div>
    )
  }
  if (layout === 'speaker' && tiles.length > 1) {
    const featured = featuredTile(tiles)
    return (
      <div className="flex min-w-0 flex-1 gap-3 max-md:flex-col">
        {featured ? <Tile key={featured.identity} tile={featured} className="flex-1" /> : null}
        <div className="flex w-56 flex-col gap-3 overflow-y-auto max-md:w-auto max-md:flex-row">
          {otherTiles(tiles, featured).map((tile) => (
            <Tile key={tile.identity} tile={tile} className="aspect-video flex-none max-md:w-40" />
          ))}
        </div>
      </div>
    )
  }
  const columns = Math.min(columnsFor(tiles.length), phone ? 2 : 4)
  return (
    <div className="grid min-w-0 flex-1 auto-rows-fr gap-3" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
      {tiles.map((tile) => (
        <Tile key={tile.identity} tile={tile} />
      ))}
    </div>
  )
}
