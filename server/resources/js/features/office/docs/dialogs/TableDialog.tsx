import { useState } from 'react'
import Box from '@mui/material/Box'
import ButtonBase from '@mui/material/ButtonBase'
import Typography from '@mui/material/Typography'
import { useT } from '@/i18n'
import { Dialog } from '@/ui/Dialog'

const SIZE = 8

type Props = { onPick: (rows: number, cols: number) => void; onClose: () => void }

export function TableDialog({ onPick, onClose }: Props) {
  const t = useT()
  const [hover, setHover] = useState({ rows: 1, cols: 1 })
  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : onClose())} title={t('office.table.title')} width={320}>
      <Box role="grid" sx={{ display: 'grid', gridTemplateColumns: `repeat(${SIZE}, 28px)`, gap: '3px', justifyContent: 'center', mb: 1.5 }}>
        {Array.from({ length: SIZE * SIZE }, (_, index) => {
          const row = Math.floor(index / SIZE) + 1
          const col = (index % SIZE) + 1
          const inside = row <= hover.rows && col <= hover.cols
          return (
            <ButtonBase
              key={index}
              role="gridcell"
              aria-label={t('office.table.size', { rows: row, cols: col })}
              onMouseEnter={() => setHover({ rows: row, cols: col })}
              onFocus={() => setHover({ rows: row, cols: col })}
              onClick={() => onPick(row, col)}
              sx={{ width: 28, height: 28, border: '1px solid', borderColor: inside ? 'primary.main' : 'outlineVariant', bgcolor: inside ? 'primaryContainer.main' : 'background.paper' }}
            />
          )
        })}
      </Box>
      <Typography align="center" color="text.secondary">
        {t('office.table.size', { rows: hover.rows, cols: hover.cols })}
      </Typography>
    </Dialog>
  )
}
