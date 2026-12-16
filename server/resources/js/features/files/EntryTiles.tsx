import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import type { FileEntry } from '@/types/api'
import { useT } from '@/i18n'
import type { MarqueeBox } from '@/ui/hooks/useMarquee'
import { EntryTile } from './EntryTile'
import type { EntryBinding } from './binding'
import { normalizeRect } from './marquee'
import type { TileLayout } from './tiles'

type Props = {
  entries: readonly FileEntry[]
  layout: TileLayout
  visible: ReadonlySet<number>
  selection: ReadonlySet<number>
  focus: number | null
  bind: (entry: FileEntry) => EntryBinding
  marquee: MarqueeBox | null
}

export function EntryTiles({ entries, layout, visible, selection, focus, bind, marquee }: Props) {
  const t = useT()
  const { metrics } = layout
  const rect = marquee ? normalizeRect(marquee.from.x, marquee.from.y, marquee.to.x, marquee.to.y) : null
  return (
    <Box role="presentation" sx={{ position: 'relative', height: layout.total }}>
      {layout.rows.map((row, rowIndex) => {
        if (row.kind === 'heading') {
          return (
            <Box key={`h-${row.section}`} role="row" sx={{ display: 'contents' }}>
              <Typography role="columnheader" variant="body1" color="text.secondary" sx={{ fontWeight: 450, position: 'absolute', left: metrics.padding, top: row.top, height: row.height, display: 'flex', alignItems: 'center' }}>
                {t(row.section === 'folders' ? 'files.section.folders' : 'files.section.files')}
              </Typography>
            </Box>
          )
        }
        if (!visible.has(rowIndex)) return null
        return (
          <Box key={`r-${rowIndex}`} role="row" sx={{ display: 'contents' }}>
            {Array.from({ length: row.count }, (_, column) => {
          const index = row.start + column
          const entry = entries[index]
          if (!entry) return null
          return (
            <EntryTile
              key={entry.id}
              entry={entry}
              index={index}
              left={metrics.padding + column * (metrics.tileWidth + metrics.gap)}
              top={row.top}
              width={metrics.tileWidth}
              height={row.section === 'folders' ? metrics.folderHeight : metrics.cardHeight}
              selected={selection.has(entry.id)}
              active={focus === entry.id}
              binding={bind(entry)}
            />
          )
            })}
          </Box>
        )
      })}
      {rect ? (
        <Box sx={{ position: 'absolute', left: 0, top: 0, border: '1px solid', borderColor: 'primary.main', backgroundColor: 'primary.main', opacity: 0.16, pointerEvents: 'none', transform: `translate(${rect.left}px, ${rect.top}px)`, width: rect.right - rect.left, height: rect.bottom - rect.top }} />
      ) : null}
    </Box>
  )
}
