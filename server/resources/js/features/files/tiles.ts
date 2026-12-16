import { intersects, type Rect } from './marquee'
import type { NavKey } from './gridNav'

export type Section = 'folders' | 'files'

export type TileMetrics = {
  columns: number
  tileWidth: number
  folderHeight: number
  cardHeight: number
  gap: number
  padding: number
  headingHeight: number
}

export type TileRow =
  | { kind: 'heading'; section: Section; top: number; height: number }
  | { kind: 'tiles'; section: Section; start: number; count: number; top: number; height: number }

export type TileLayout = { rows: TileRow[]; total: number; metrics: TileMetrics; folders: number; files: number }

const FOLDER_HEIGHT = 48
const HEADER_HEIGHT = 48

export function tileMetrics(width: number): TileMetrics {
  const compact = width > 0 && width < 520
  const gap = compact ? 8 : 16
  const padding = compact ? 12 : 16
  const minTile = compact ? 148 : 216
  const usable = Math.max(0, width - padding * 2)
  const columns = Math.max(1, Math.floor((usable + gap) / (minTile + gap)))
  const tileWidth = columns === 1 ? usable : (usable - gap * (columns - 1)) / columns
  return { columns, tileWidth, folderHeight: FOLDER_HEIGHT, cardHeight: HEADER_HEIGHT + Math.round(tileWidth * 0.62), gap, padding, headingHeight: 40 }
}

export function buildLayout(folders: number, files: number, metrics: TileMetrics): TileLayout {
  const rows: TileRow[] = []
  let top = metrics.padding
  const push = (section: Section, count: number, start: number, tileHeight: number) => {
    if (count === 0) return
    rows.push({ kind: 'heading', section, top, height: metrics.headingHeight })
    top += metrics.headingHeight
    for (let index = 0; index < count; index += metrics.columns) {
      const inRow = Math.min(metrics.columns, count - index)
      const height = tileHeight + metrics.gap
      rows.push({ kind: 'tiles', section, start: start + index, count: inRow, top, height })
      top += height
    }
    top += metrics.gap
  }
  push('folders', folders, 0, metrics.folderHeight)
  push('files', files, folders, metrics.cardHeight)
  return { rows, total: top + metrics.padding, metrics, folders, files }
}

export function tileRect(layout: TileLayout, index: number): Rect | null {
  const { metrics } = layout
  const row = layout.rows.find((candidate) => candidate.kind === 'tiles' && index >= candidate.start && index < candidate.start + candidate.count)
  if (!row || row.kind !== 'tiles') return null
  const column = (index - row.start) % metrics.columns
  const left = metrics.padding + column * (metrics.tileWidth + metrics.gap)
  const height = row.section === 'folders' ? metrics.folderHeight : metrics.cardHeight
  return { left, top: row.top, right: left + metrics.tileWidth, bottom: row.top + height }
}

export function tilesInRect(layout: TileLayout, rect: Rect): number[] {
  const found: number[] = []
  for (const row of layout.rows) {
    if (row.kind !== 'tiles' || row.top + row.height < rect.top || row.top > rect.bottom) continue
    for (let index = row.start; index < row.start + row.count; index += 1) {
      const box = tileRect(layout, index)
      if (box && intersects(rect, box)) found.push(index)
    }
  }
  return found
}

export function rowOfIndex(layout: TileLayout, index: number): number {
  return layout.rows.findIndex((row) => row.kind === 'tiles' && index >= row.start && index < row.start + row.count)
}

export function nextTileIndex(current: number, key: NavKey, folders: number, files: number, columns: number, pageSize: number): number {
  const count = folders + files
  if (count === 0) return -1
  const last = count - 1
  const clamp = (value: number) => Math.min(last, Math.max(0, value))
  if (current < 0) return key === 'End' ? last : 0
  const inFolders = current < folders
  const offset = inFolders ? current : current - folders
  const sectionCount = inFolders ? folders : files
  const column = offset % columns
  const lastRowStart = Math.floor((sectionCount - 1) / columns) * columns
  switch (key) {
    case 'ArrowRight':
      return clamp(current + 1)
    case 'ArrowLeft':
      return clamp(current - 1)
    case 'ArrowDown': {
      if (offset + columns < sectionCount) return current + columns
      if (offset < lastRowStart) return (inFolders ? 0 : folders) + sectionCount - 1
      if (inFolders && files > 0) return folders + Math.min(column, files - 1)
      return current
    }
    case 'ArrowUp': {
      if (offset - columns >= 0) return current - columns
      if (!inFolders && folders > 0) {
        const previousLast = Math.floor((folders - 1) / columns) * columns
        return Math.min(previousLast + column, folders - 1)
      }
      return current
    }
    case 'Home':
      return 0
    case 'End':
      return last
    case 'PageDown':
      return clamp(current + pageSize * columns)
    case 'PageUp':
      return clamp(current - pageSize * columns)
  }
}
