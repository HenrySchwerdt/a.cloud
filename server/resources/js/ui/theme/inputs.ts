import { v } from './vars'
import type { Components, Theme } from '@mui/material/styles'

export const inputs: Components<Theme> = {
  MuiOutlinedInput: {
    styleOverrides: {
      root: () => ({
        borderRadius: 4,
        backgroundColor: 'transparent',
        '& .MuiOutlinedInput-notchedOutline': { borderColor: v.outline },
        '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: v.text },
        '&.Mui-focused .MuiOutlinedInput-notchedOutline': { borderWidth: 2, borderColor: v.primary },
      }),
      input: { padding: '14px 16px' },
    },
  },
  MuiInputLabel: { styleOverrides: { root: () => ({ color: v.textVariant }) } },
  MuiFormHelperText: { styleOverrides: { root: { margin: '4px 16px 0', fontSize: '0.75rem' } } },
  MuiSwitch: {
    styleOverrides: {
      root: { width: 52, height: 32, padding: 0 },
      switchBase: () => ({
        padding: 4,
        '&.Mui-checked': { transform: 'translateX(20px)', color: v.onPrimary, '& + .MuiSwitch-track': { opacity: 1, backgroundColor: v.primary, border: 0 } },
      }),
      thumb: { width: 16, height: 16, boxShadow: 'none', margin: 4 },
      track: () => ({ borderRadius: 16, opacity: 1, backgroundColor: v.surfaceHighest, border: `2px solid ${v.outline}`, boxSizing: 'border-box' }),
    },
  },
  MuiCheckbox: { styleOverrides: { root: { padding: 11 } } },
  MuiTabs: { styleOverrides: { indicator: { height: 3, borderRadius: '3px 3px 0 0' } } },
  MuiTab: { styleOverrides: { root: { textTransform: 'none', fontWeight: 500, fontSize: '0.875rem', minHeight: 48 } } },
}
