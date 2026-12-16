import type { ChangeEventHandler, FocusEventHandler, InputHTMLAttributes, KeyboardEventHandler, ReactNode } from 'react'
import InputBase from '@mui/material/InputBase'
import { tokens } from '../theme/tokens'

type Props = {
  value?: string
  defaultValue?: string
  onChange?: ChangeEventHandler<HTMLInputElement | HTMLTextAreaElement>
  onKeyDown?: KeyboardEventHandler<HTMLElement>
  onBlur?: FocusEventHandler<HTMLElement>
  onFocus?: FocusEventHandler<HTMLElement>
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

export function InlineInput({ value, defaultValue, onChange, onKeyDown, onBlur, onFocus, placeholder, label, multiline, startIcon, endAdornment, readOnly, disabled, autoFocus, selectOnFocus, variant = 'outlined', pill, align = 'left', width, height = tokens.density.control, fitContent, inputProps }: Props) {
  const title = variant === 'title'
  const outlined = variant === 'outlined'
  const size = fitContent && value !== undefined ? `${Math.max(value.length, placeholder?.length ?? 1) + 1}ch` : undefined
  return (
    <InputBase
      value={value}
      defaultValue={defaultValue}
      onChange={onChange}
      onKeyDown={onKeyDown}
      onBlur={onBlur}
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
        fontSize: title ? (height < 48 ? 20 : { xs: 20, md: 24 }) : 14,
        bgcolor: variant === 'filled' ? 'surfaceContainer' : undefined,
        color: 'text.primary',
        borderRadius: title ? 0 : pill ? 999 : `${tokens.radius.control}px`,
        border: '1px solid',
        borderColor: outlined ? 'outline' : 'transparent',
        ...(title && { px: 0, border: 0, borderBottom: '2px solid', borderColor: 'outlineVariant' }),
        ...(multiline && { alignItems: 'flex-start', py: 1.5 }),
        '&:hover': { borderColor: outlined ? 'text.primary' : 'outline' },
        '&.Mui-focused': { borderColor: 'primary.main', boxShadow: title ? 'none' : (theme) => `0 0 0 1px ${theme.vars?.palette.primary.main ?? theme.palette.primary.main}` },
        '& input': { p: title ? '0 2px' : 0, textAlign: align, height: '100%' },
        '& textarea': { p: 0, textAlign: align },
        '& input::placeholder, & textarea::placeholder': { color: 'text.secondary', opacity: 1 },
        '&.Mui-disabled': { opacity: 0.38 },
      }}
    />
  )
}
