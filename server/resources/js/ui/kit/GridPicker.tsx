import { useState } from 'react'
import Box from '@mui/material/Box'
import ButtonBase from '@mui/material/ButtonBase'
import Typography from '@mui/material/Typography'

type Props = { rows?: number; columns?: number; caption: (rows: number, columns: number) => string; onPick: (rows: number, columns: number) => void; onHighlight?: (size: { rows: number; columns: number } | null) => void }

export function GridPicker({ rows = 8, columns = 10, caption, onPick, onHighlight }: Props) {
  const [hover, setHover] = useState<{ row: number; column: number }>({ row: 0, column: 0 })
  const set = (row: number, column: number) => {
    setHover({ row, column })
    onHighlight?.(row === 0 ? null : { rows: row, columns: column })
  }
  return (
    <Box sx={{ display: 'grid', gap: 1 }} onMouseLeave={() => set(0, 0)}>
      <Box role="grid" aria-label={caption(hover.row || 1, hover.column || 1)} sx={{ display: 'grid', gridTemplateColumns: `repeat(${columns}, 18px)`, gap: '2px' }}>
        {Array.from({ length: rows * columns }, (_, index) => {
          const row = Math.floor(index / columns) + 1
          const column = (index % columns) + 1
          const active = row <= hover.row && column <= hover.column
          return (
            <ButtonBase
              key={index}
              role="gridcell"
              aria-label={caption(row, column)}
              onMouseEnter={() => set(row, column)}
              onFocus={() => set(row, column)}
              onClick={() => onPick(row, column)}
              sx={{ width: 18, height: 18, border: '1px solid', borderColor: active ? 'primary.main' : 'outlineVariant', bgcolor: active ? 'primaryContainer.main' : 'transparent', borderRadius: '2px' }}
            />
          )
        })}
      </Box>
      <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center', minHeight: 20 }}>
        {hover.row > 0 ? caption(hover.row, hover.column) : ''}
      </Typography>
    </Box>
  )
}
