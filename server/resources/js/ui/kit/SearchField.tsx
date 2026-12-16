import type { FormEvent, InputHTMLAttributes, KeyboardEvent, FocusEvent, Ref } from 'react'
import Box from '@mui/material/Box'
import InputBase from '@mui/material/InputBase'
import { IconButton } from '../Button'
import { Icon } from '../Icon'
import { tokens } from '../theme/tokens'
import { SearchIcon, XIcon } from 'lucide-react'

type Props = {
  label: string
  placeholder: string
  clearLabel?: string
  value?: string
  defaultValue?: string
  name?: string
  inputRef?: Ref<HTMLInputElement>
  inputProps?: InputHTMLAttributes<HTMLInputElement>
  squareBottom?: boolean
  maxWidth?: number | string
  onChange?: (text: string) => void
  onClear?: () => void
  onSubmit?: () => void
  onKeyDown?: (event: KeyboardEvent<HTMLInputElement>) => void
  onFocus?: (event: FocusEvent<HTMLInputElement>) => void
}

export function SearchField({ label, placeholder, clearLabel, value, defaultValue, name, inputRef, inputProps, squareBottom = false, maxWidth, onChange, onClear, onSubmit, onKeyDown, onFocus }: Props) {
  return (
    <Box
      component="form"
      role="search"
      onSubmit={(event: FormEvent) => {
        event.preventDefault()
        onSubmit?.()
      }}
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: 1,
        width: '100%',
        maxWidth,
        height: tokens.density.field,
        pl: 1.5,
        pr: 0.5,
        bgcolor: 'background.paper',
        border: '1px solid',
        borderColor: 'outlineVariant',
        borderRadius: squareBottom ? '8px 8px 0 0' : 2,
        '&:hover': { borderColor: 'outline' },
        '&:focus-within': { borderColor: 'primary.main', boxShadow: '0 0 0 1px var(--mui-palette-primary-main)' },
      }}
    >
      <Box component="span" sx={{ display: 'inline-flex', flex: 'none', color: 'text.secondary' }}><Icon icon={SearchIcon} size={20} /></Box>
      <InputBase
        inputRef={inputRef}
        type="search"
        fullWidth
        name={name}
        placeholder={placeholder}
        value={value}
        defaultValue={defaultValue}
        autoComplete="off"
        onChange={onChange ? (event) => onChange(event.target.value) : undefined}
        onKeyDown={onKeyDown}
        onFocus={onFocus}
        slotProps={{ input: { 'aria-label': label, enterKeyHint: 'search', ...inputProps, style: { padding: 0 } } }}
        sx={{ fontSize: '0.875rem', '& input::placeholder': { color: 'text.secondary', opacity: 1 }, '& input::-webkit-search-cancel-button': { display: 'none' } }}
      />
      {value && onClear && clearLabel ? <IconButton small icon={XIcon} label={clearLabel} onClick={onClear} /> : null}
    </Box>
  )
}
