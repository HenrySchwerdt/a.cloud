import type { ChangeEventHandler, FocusEventHandler, InputHTMLAttributes, KeyboardEventHandler, MouseEventHandler, ReactNode } from 'react'
import InputBase from '@mui/material/InputBase'
import type { Theme } from '@mui/material/styles'
import { tokens } from '../theme/tokens'

type Props = {
  value?: string
  defaultValue?: string
  onChange?: ChangeEventHandler<HTMLInputElement | HTMLTextAreaElement>
  onKeyDown?: KeyboardEventHandler<HTMLElement>
  onBlur?: FocusEventHandler<HTMLElement>
  onFocus?: FocusEventHandler<HTMLElement>
  onClick?: MouseEventHandler<HTMLElement>
  placeholder?: string
  label: string
  multiline?: boolean
  startIcon?: ReactNode
  endAdornment?: ReactNode
  readOnly?: boolean
  disabled?: boolean
  autoFocus?: boolean
  selectOnFocus?: boolean
  variant?: 'plain' | 'outlined' | 'title' | 'filled'
  pill?: boolean
  align?: 'left' | 'center' | 'right'
  width?: number | string
  height?: number
  fitContent?: boolean
  inputProps?: InputHTMLAttributes<HTMLInputElement> & Record<`data-${string}`, string | undefined>
}

export function InlineInput({ value, defaultValue, onChange, onKeyDown, onBlur, onFocus, onClick, placeholder, label, multiline, startIcon, endAdornment, readOnly, disabled, autoFocus, selectOnFocus, variant = 'outlined', pill, align = 'left', width, height = tokens.density.control, fitContent, inputProps }: Props) {
  const title = variant === 'title'
  const outlined = variant === 'outlined'
  const plain = variant === 'plain'
  const ring = (theme: Theme) => `0 0 0 3px color-mix(in srgb, ${theme.vars?.palette.primary.main ?? theme.palette.primary.main} 28%, transparent)`
  const size = fitContent && value !== undefined ? `${Math.max(value.length, placeholder?.length ?? 1) + 1}ch` : undefined
  return (
    <InputBase
      value={value}
      defaultValue={defaultValue}
      onChange={onChange}
      onKeyDown={onKeyDown}
      onBlur={onBlur}
      onClick={onClick}
      onFocus={(event) => {
        if (selectOnFocus) event.target.select()
        onFocus?.(event)
      }}
      placeholder={placeholder}
      multiline={multiline}
      readOnly={readOnly}
      disabled={disabled}
      autoFocus={autoFocus}
      startAdornment={startIcon}
      endAdornment={endAdornment}
      inputProps={{ 'aria-label': label, ...inputProps }}
      sx={{
        width: size ?? width,
        minHeight: height,
        px: 1,
        gap: 0.75,
        fontSize: title ? 20 : 14,
        fontWeight: title ? 600 : 400,
        letterSpacing: title ? '-0.2px' : 0,
        bgcolor: variant === 'filled' ? 'surfaceContainer' : undefined,
        color: 'text.primary',
        borderRadius: `${pill ? tokens.radius.control : tokens.radius.field}px`,
        border: '1px solid',
        borderColor: outlined ? 'outline' : 'transparent',
        transition: 'background-color 120ms, box-shadow 120ms',
        ...(title && { px: 0, border: 0 }),
        ...(multiline && { alignItems: 'flex-start', py: 0.75 }),
        '&:hover': plain && !readOnly && !disabled ? { bgcolor: 'action.hover' } : {},
        '&.Mui-focused': title ? {} : { borderColor: 'primary.main', bgcolor: 'background.paper', boxShadow: ring },
        '& input': { p: title ? '0 2px' : 0, textAlign: align, height: '100%' },
        '& textarea': { p: 0, textAlign: align },
        '& input::placeholder, & textarea::placeholder': { color: 'text.secondary', opacity: 1 },
        '&.Mui-disabled': { opacity: 0.38 },
      }}
    />
  )
}
