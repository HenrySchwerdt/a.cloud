import type { ReactNode } from 'react'
import Box from '@mui/material/Box'
import ButtonBase from '@mui/material/ButtonBase'
import Typography from '@mui/material/Typography'
import { tokens } from '../theme/tokens'

export type GalleryItem = { id: string; preview: ReactNode; label: string }

type Props = { items: readonly GalleryItem[]; columns?: number; selected?: string | null; onPick: (id: string) => void; onHighlight?: (id: string | null) => void }

export function Gallery({ items, columns = 4, selected = null, onPick, onHighlight }: Props) {
  return (
    <Box role="listbox" sx={{ display: 'grid', gridTemplateColumns: `repeat(${columns}, 1fr)`, gap: 0.75 }}>
      {items.map((item) => (
        <ButtonBase
          key={item.id}
          role="option"
          aria-selected={item.id === selected}
          aria-label={item.label}
          onClick={() => onPick(item.id)}
          onMouseEnter={() => onHighlight?.(item.id)}
          onMouseLeave={() => onHighlight?.(null)}
          onFocus={() => onHighlight?.(item.id)}
          onBlur={() => onHighlight?.(null)}
          sx={{ flexDirection: 'column', gap: 0.5, p: 0.75, borderRadius: `${tokens.radius.control}px`, border: '1px solid', borderColor: item.id === selected ? 'primary.main' : 'outlineVariant', bgcolor: item.id === selected ? 'secondaryContainer.main' : 'transparent', color: item.id === selected ? 'secondaryContainer.contrastText' : 'text.primary', '&:hover': { bgcolor: item.id === selected ? 'secondaryContainer.main' : 'action.hover' } }}
        >
          <Box sx={{ width: '100%', minHeight: 40, display: 'grid', placeItems: 'center', overflow: 'hidden' }}>{item.preview}</Box>
          <Typography variant="body2" noWrap sx={{ maxWidth: '100%', fontSize: 12 }}>
            {item.label}
          </Typography>
        </ButtonBase>
      ))}
    </Box>
  )
}
