import { useState } from 'react'
import Box from '@mui/material/Box'
import ButtonBase from '@mui/material/ButtonBase'
import Typography from '@mui/material/Typography'
import { Button, IconButton } from '../Button'
import { TextField } from '../Fields'
import { Tooltip } from './Tooltip'
import { PALETTE } from './palette'
import { CircleXIcon, PlusIcon } from 'lucide-react'

type Props = {
  value: string | null
  documentColors?: readonly string[]
  resetLabel: string
  documentLabel: string
  customLabel: string
  addLabel: string
  onPick: (color: string | null) => void
  onHighlight?: (color: string | null) => void
}

const HEX = /^#?([0-9a-f]{6})$/i

function Swatch({ color, selected, onPick, onHighlight }: { color: string; selected: boolean; onPick: (color: string) => void; onHighlight?: (color: string | null) => void }) {
  return (
    <Tooltip label={color} placement="top">
    <ButtonBase
      aria-label={color}
      aria-pressed={selected}
      onClick={() => onPick(color)}
      onMouseEnter={() => onHighlight?.(color)}
      onMouseLeave={() => onHighlight?.(null)}
      onFocus={() => onHighlight?.(color)}
      onBlur={() => onHighlight?.(null)}
      sx={{ width: 20, height: 20, borderRadius: '50%', bgcolor: color, border: '1px solid', borderColor: 'outlineVariant', outline: selected ? '2px solid' : 'none', outlineColor: 'primary.main', outlineOffset: 1, '&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: 1 } }}
    />
    </Tooltip>
  )
}

export function ColorPicker({ value, documentColors = [], resetLabel, documentLabel, customLabel, addLabel, onPick, onHighlight }: Props) {
  const [hex, setHex] = useState('')
  const parsed = HEX.exec(hex.trim())
  return (
    <Box sx={{ display: 'grid', gap: 1, width: 'max-content' }}>
      <Button variant="text" compact icon={CircleXIcon} onClick={() => onPick(null)}>
        {resetLabel}
      </Button>
      <Box role="grid" sx={{ display: 'grid', gap: '4px' }}>
        {PALETTE.map((row) => (
          <Box key={row[0]} role="row" sx={{ display: 'flex', gap: '4px' }}>
            {row.map((color) => (
              <Swatch key={color} color={color} selected={value === color} onPick={onPick} onHighlight={onHighlight} />
            ))}
          </Box>
        ))}
      </Box>
      {documentColors.length > 0 ? (
        <Box>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>
            {documentLabel}
          </Typography>
          <Box sx={{ display: 'flex', gap: '4px', flexWrap: 'wrap', maxWidth: 236 }}>
            {documentColors.map((color) => (
              <Swatch key={color} color={color} selected={value === color} onPick={onPick} onHighlight={onHighlight} />
            ))}
          </Box>
        </Box>
      ) : null}
      <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
        <Box aria-hidden sx={{ width: 28, height: 28, flex: 'none', borderRadius: '50%', border: '1px solid', borderColor: 'outlineVariant', bgcolor: parsed?.[1] ? `#${parsed[1]}` : 'transparent' }} />
        <TextField label={customLabel} value={hex} onChange={(event) => setHex(event.target.value)} />
        <IconButton icon={PlusIcon} label={addLabel} disabled={!parsed} onClick={() => parsed?.[1] && onPick(`#${parsed[1].toLowerCase()}`)} />
      </Box>
    </Box>
  )
}
