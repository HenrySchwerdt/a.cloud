import type { FormEvent, InputHTMLAttributes, KeyboardEvent, FocusEvent, Ref } from 'react'
import Box from '@mui/material/Box'
import InputBase from '@mui/material/InputBase'
import { IconButton } from '../Button'
import { Icon } from '../Icon'
import { tokens } from '../theme/tokens'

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
        pl: 1,
        pr: 0.5,
        bgcolor: 'background.paper',
        border: '1px solid',
        borderColor: 'outline',
        borderRadius: squareBottom ? `${tokens.radius.field}px ${tokens.radius.field}px 0 0` : `${tokens.radius.field}px`,
        transition: 'box-shadow 120ms cubic-bezier(0.2, 0, 0, 1)',
        '&:focus-within': { borderColor: 'primary.main', boxShadow: '0 0 0 3px color-mix(in srgb, var(--mui-palette-primary-main) 28%, transparent)' },
      }}
    >
      <Icon name="search" size={tokens.icon.small} sx={{ color: 'text.secondary', flex: 'none' }} />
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
        sx={{ fontSize: '0.8125rem', '& input::placeholder': { color: 'text.secondary', opacity: 1 }, '& input::-webkit-search-cancel-button': { display: 'none' } }}
      />
      {value && onClear && clearLabel ? <IconButton small icon="close" label={clearLabel} onClick={onClear} /> : null}
    </Box>
  )
}
