import type { ReactNode } from 'react'
import Autocomplete from '@mui/material/Autocomplete'
import InputBase from '@mui/material/InputBase'

export type CommandOption = { id: string; label: string }

export function CommandPicker({ options, label, placeholder, emptyText, icon, onPick }: {
  options: readonly CommandOption[]
  label: string
  placeholder: string
  emptyText: string
  icon?: ReactNode
  onPick: (id: string) => void
}) {
  return (
    <Autocomplete options={options} value={null} blurOnSelect clearOnBlur autoHighlight handleHomeEndKeys
      getOptionLabel={(option) => option.label} getOptionKey={(option) => option.id} noOptionsText={emptyText}
      onChange={(_event, option) => { if (option) onPick(option.id) }}
      slotProps={{ paper: { sx: { mt: 0.5, minWidth: 320 } }, popper: { placement: 'bottom-start' } }}
      sx={{ width: 100, flex: 'none', '&:focus-within': { width: 240 }, transition: 'width 150ms' }}
      renderInput={(params) => (
        <InputBase id={params.id} ref={params.slotProps.input.ref} onMouseDown={params.slotProps.input.onMouseDown}
          slotProps={{ input: { ...params.slotProps.htmlInput, 'aria-label': label } }} placeholder={placeholder}
          startAdornment={icon}
          sx={{ height: 28, borderRadius: '14px', bgcolor: 'background.paper', fontSize: 14, width: '100%', pr: 1, '& input::placeholder': { color: 'text.primary', opacity: 1 } }} />
      )} />
  )
}
