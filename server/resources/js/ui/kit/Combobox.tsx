import { useReducer, useState, type ReactNode } from 'react'
import Box from '@mui/material/Box'
import ButtonBase from '@mui/material/ButtonBase'
import Paper from '@mui/material/Paper'
import Popper from '@mui/material/Popper'
import { Icon } from '../Icon'
import { tokens } from '../theme/tokens'
import { InlineInput } from './InlineInput'
import { ChevronDownIcon } from 'lucide-react'

export type ComboOption = { value: string; label: ReactNode; text: string }

type Props = { label: string; value: string; options: readonly ComboOption[]; onChange: (value: string) => void; onHighlight?: (value: string | null) => void; width?: number; popupWidth?: number }

type State = { open: boolean; text: string | null; index: number }
const merge = (state: State, change: Partial<State>): State => ({ ...state, ...change })

export function Combobox({ label, value, options, onChange, onHighlight, width = 160, popupWidth }: Props) {
  const [state, patch] = useReducer(merge, { open: false, text: null, index: 0 })
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const current = options.find((option) => option.value === value)
  const query = state.text ?? ''
  const shown = state.text === null ? options : options.filter((option) => option.text.toLowerCase().includes(query.toLowerCase()))
  const close = () => {
    patch({ open: false, text: null, index: 0 })
    onHighlight?.(null)
  }
  const pick = (option: ComboOption) => {
    close()
    onChange(option.value)
  }
  const move = (next: number) => {
    const index = Math.min(shown.length - 1, Math.max(0, next))
    patch({ open: true, index })
    onHighlight?.(shown[index]?.value ?? null)
  }
  return (
    <Box ref={setAnchor} sx={{ width }}>
      <InlineInput
        label={label}
        width="100%"
        selectOnFocus
        value={state.text ?? current?.text ?? value}
        onFocus={() => patch({ open: true })}
        onChange={(event) => patch({ text: event.target.value, open: true, index: 0 })}
        onBlur={close}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown') {
            event.preventDefault()
            move(state.open ? state.index + 1 : 0)
          }
          if (event.key === 'ArrowUp') {
            event.preventDefault()
            move(state.index - 1)
          }
          if (event.key === 'Enter') {
            const option = shown[state.index]
            if (option) pick(option)
          }
          if (event.key === 'Escape') close()
        }}
        endAdornment={<Box component="span" sx={{ display: 'inline-flex', flex: 'none', color: 'text.secondary' }}><Icon icon={ChevronDownIcon} size={20} /></Box>}
        inputProps={{ role: 'combobox', 'aria-expanded': state.open, 'aria-autocomplete': 'list' }}
      />
      <Popper open={state.open && shown.length > 0} anchorEl={anchor} placement="bottom-start" sx={{ zIndex: 'modal' }}>
        <Paper role="listbox" aria-label={label} elevation={tokens.elevation.surface} sx={{ mt: 0.5, py: 0.5, width: popupWidth ?? 'max-content', minWidth: width, maxHeight: 320, overflowY: 'auto', borderRadius: `${tokens.radius.surface}px` }}>
          {shown.map((option, index) => (
            <ButtonBase
              key={option.value}
              role="option"
              aria-selected={option.value === value}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => pick(option)}
              onMouseEnter={() => {
                patch({ index })
                onHighlight?.(option.value)
              }}
              sx={{ display: 'flex', width: '100%', justifyContent: 'flex-start', minHeight: tokens.density.dense, px: 1.5, fontSize: 14, bgcolor: option.value === value ? 'secondaryContainer.main' : index === state.index ? 'action.hover' : 'transparent', color: option.value === value ? 'secondaryContainer.contrastText' : 'text.primary' }}
            >
              {option.label}
            </ButtonBase>
          ))}
        </Paper>
      </Popper>
    </Box>
  )
}
