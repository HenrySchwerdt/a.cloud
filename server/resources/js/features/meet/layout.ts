import type { LiveTile } from '@/ui/hooks/liveSnapshot'

export type StageLayout = 'grid' | 'speaker'

export function featuredTile(tiles: readonly LiveTile[]): LiveTile | undefined {
  const remote = tiles.filter((tile) => !tile.isLocal)
  return tiles.find((tile) => tile.screen !== null) ?? remote.find((tile) => tile.speaking && tile.micOn) ?? remote[0] ?? tiles[0]
}

export function otherTiles(tiles: readonly LiveTile[], featured: LiveTile | undefined): LiveTile[] {
  return tiles.filter((tile) => tile.identity !== featured?.identity)
}

export function nextLayout(layout: StageLayout): StageLayout {
  return layout === 'grid' ? 'speaker' : 'grid'
}
