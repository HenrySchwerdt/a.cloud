import type { ReactNode } from 'react'
import Box from '@mui/material/Box'
import ButtonBase from '@mui/material/ButtonBase'
import Paper from '@mui/material/Paper'
import Popper from '@mui/material/Popper'

export type InputSuggestion = { id: string; label: ReactNode }

export function InputSuggestions({ anchor, label, options, active, onPick, id }: {
  anchor: HTMLElement | null
  label: string
  options: readonly InputSuggestion[]
  active: number
  onPick: (index: number) => void
  id: string
}) {
  return (
    <Popper open={anchor !== null && options.length > 0} anchorEl={anchor} placement="bottom-start" sx={{ zIndex: 'modal' }}>
      <Paper id={id} role="listbox" aria-label={label} elevation={3} sx={{ minWidth: 200, maxHeight: 280, overflowY: 'auto', borderRadius: '8px', py: 0.5 }}>
        {options.map((option, index) => (
          <ButtonBase key={option.id} id={`${id}-${index}`} role="option" aria-selected={index === active} tabIndex={-1}
            onMouseDown={(event) => event.preventDefault()} onClick={() => onPick(index)}
            sx={{ display: 'flex', justifyContent: 'flex-start', width: '100%', px: 1.5, py: 0.75, bgcolor: index === active ? 'secondaryContainer.main' : 'transparent' }}>
            <Box component="span">{option.label}</Box>
          </ButtonBase>
        ))}
      </Paper>
    </Popper>
  )
}
