import Box from '@mui/material/Box'
import type { ReactNode } from 'react'

export type Columns = 'wide' | 'medium' | 'narrow'

export const GRID: Record<Columns, string> = {
  wide: '40px minmax(160px, 2fr) minmax(160px, 2fr) minmax(120px, 1.3fr) minmax(140px, 1.6fr) minmax(100px, 1.2fr) 128px',
  medium: '40px minmax(140px, 2fr) minmax(140px, 2fr) minmax(110px, 1.3fr) 128px',
  narrow: '40px minmax(0, 1fr) 40px',
}

export function columnsFor(width: number): Columns {
  if (width >= 1000) return 'wide'
  if (width >= 640) return 'medium'
  return 'narrow'
}

export function RowFrame({ columns, children, height = 48 }: { columns: Columns; children: ReactNode; height?: number }) {
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: GRID[columns], alignItems: 'center', columnGap: 2, height, px: { xs: 1, sm: 2 }, boxSizing: 'border-box' }}>{children}</Box>
  )
}
