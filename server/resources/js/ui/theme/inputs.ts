import { tokens } from './tokens'
import { v } from './vars'
import type { Components, Theme } from '@mui/material/styles'

export const inputs: Components<Theme> = {
  MuiOutlinedInput: {
    styleOverrides: {
      root: () => ({
        borderRadius: tokens.radius.field,
        backgroundColor: v.surface,
        '& .MuiOutlinedInput-notchedOutline': { borderColor: v.outline },
        '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: v.text },
        '&.Mui-focused .MuiOutlinedInput-notchedOutline': { borderWidth: 2, borderColor: v.primary },
      }),
      input: { padding: '9px 12px', height: 22, boxSizing: 'content-box' },
      multiline: { padding: '9px 12px', '& .MuiOutlinedInput-input': { padding: 0, height: 'auto' } },
    },
  },
  MuiInputLabel: { styleOverrides: { root: () => ({ color: v.textVariant, fontSize: '0.875rem' }) } },
  MuiTextField: { defaultProps: { size: 'small' } },
  MuiFormHelperText: { styleOverrides: { root: { margin: '4px 2px 0', fontSize: '0.75rem' } } },
  MuiSwitch: {
    styleOverrides: {
      root: { width: 40, height: 24, padding: 0 },
      switchBase: () => ({
        padding: 4,
        '&.Mui-checked': { transform: 'translateX(16px)', color: v.onPrimary, '& + .MuiSwitch-track': { opacity: 1, backgroundColor: v.primary, border: 0 } },
      }),
      thumb: { width: 12, height: 12, boxShadow: 'none', margin: 2 },
      track: () => ({ borderRadius: 12, opacity: 1, backgroundColor: v.surfaceHighest, border: `2px solid ${v.outline}`, boxSizing: 'border-box' }),
    },
  },
  MuiCheckbox: { styleOverrides: { root: { padding: 8 } } },
  MuiTabs: { styleOverrides: { indicator: { height: 2, borderRadius: 0 } } },
  MuiTab: { styleOverrides: { root: { textTransform: 'none', fontWeight: 500, fontSize: '0.875rem', minHeight: tokens.density.row } } },
}
