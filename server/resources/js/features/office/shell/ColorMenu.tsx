import { useState } from 'react'
import Box from '@mui/material/Box'
import ButtonBase from '@mui/material/ButtonBase'
import Button from '@mui/material/Button'
import Popover from '@mui/material/Popover'
import Tooltip from '@mui/material/Tooltip'
import { OfficeIcon } from '../icons/OfficeIcon'
import { useRovingProps } from './RovingContext'
import { PALETTE } from './palette'
import type { ToolItem } from './types'

type Item = Extract<ToolItem, { kind: 'color' }>

export function ColorMenu({ item }: { item: Item }) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const roving = useRovingProps(item.id)
  const pick = (color: string | null) => {
    setAnchor(null)
    item.onPick(color)
  }
  return (
    <>
      <Tooltip title={item.label}>
        <ButtonBase {...roving} aria-label={item.label} aria-haspopup="true" onClick={(event) => setAnchor(event.currentTarget)} sx={{ height: 32, width: 46, borderRadius: '6px', color: 'text.primary' }}>
          <Box sx={{ position: 'relative', display: 'flex' }}>
            <OfficeIcon name={item.icon} size={20} />
            <Box sx={{ position: 'absolute', left: 2, right: 2, bottom: -1, height: 4, bgcolor: item.value ?? 'transparent', border: item.value ? undefined : '1px solid', borderColor: 'outlineVariant' }} />
          </Box>
          <OfficeIcon name="arrow_drop_down" size={20} sx={{ ml: 0.25, color: 'text.secondary' }} />
        </ButtonBase>
      </Tooltip>
      <Popover open={anchor !== null} anchorEl={anchor} onClose={() => setAnchor(null)} slotProps={{ paper: { sx: { mt: 0.5, p: 1.5, borderRadius: '8px' } } }}>
        <Button size="small" onClick={() => pick(null)} sx={{ mb: 1, minHeight: 28, px: 1 }}>
          {item.resetLabel}
        </Button>
        <Box role="grid" sx={{ display: 'grid', gap: '3px' }}>
          {PALETTE.map((row) => (
            <Box key={row[0]} role="row" sx={{ display: 'flex', gap: '3px' }}>
              {row.map((color) => (
                <ButtonBase
                  key={color}
                  role="gridcell"
                  aria-label={color}
                  onClick={() => pick(color)}
                  sx={{ width: 20, height: 20, borderRadius: '50%', bgcolor: color, border: '1px solid', borderColor: 'outlineVariant', outlineOffset: 1, outline: item.value === color ? '2px solid' : 'none', outlineColor: 'primary.main' }}
                />
              ))}
            </Box>
          ))}
        </Box>
      </Popover>
    </>
  )
}
