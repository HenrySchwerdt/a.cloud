import { tokens } from './tokens'
import { v } from './vars'
import type { Components, Theme } from '@mui/material/styles'

const focusRing = { borderWidth: 1, borderColor: v.primary }

export const inputs: Components<Theme> = {
  MuiOutlinedInput: {
    styleOverrides: {
      root: () => ({
        borderRadius: tokens.radius.field,
        backgroundColor: v.surface,
        fontSize: '0.875rem',
        transition: 'box-shadow 120ms cubic-bezier(0.2, 0, 0, 1)',
        '& .MuiOutlinedInput-notchedOutline': { borderColor: v.outline },
        '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: v.outline },
        '&.Mui-focused': { boxShadow: `0 0 0 3px ${v.ring}` },
        '&.Mui-focused .MuiOutlinedInput-notchedOutline': focusRing,
        '&.Mui-error .MuiOutlinedInput-notchedOutline': { borderColor: 'var(--mui-palette-error-main)' },
      }),
      input: { padding: '6px 12px', height: 20, lineHeight: '20px', boxSizing: 'content-box' },
      multiline: { padding: '6px 12px', '& .MuiOutlinedInput-input': { padding: 0, height: 'auto' } },
      adornedEnd: { paddingRight: 4 },
      adornedStart: { paddingLeft: 8 },
      notchedOutline: { '& legend': { fontSize: '0.75em' } },
    },
  },
  MuiFilledInput: {
    defaultProps: { disableUnderline: true },
    styleOverrides: {
      root: () => ({
        borderRadius: tokens.radius.field,
        backgroundColor: v.surface,
        border: `1px solid ${v.outline}`,
        fontSize: '0.875rem',
        '&:hover, &.Mui-focused': { backgroundColor: v.surface },
        '&.Mui-focused': { borderColor: v.primary, boxShadow: `0 0 0 3px ${v.ring}` },
        '&::before, &::after': { display: 'none' },
      }),
      input: { padding: '5px 11px', height: 20, lineHeight: '20px' },
    },
  },
  MuiInputBase: { styleOverrides: { root: { fontSize: '0.875rem' } } },
  MuiInputLabel: {
    styleOverrides: {
      root: () => ({ color: v.textVariant, fontSize: '0.875rem', lineHeight: '20px' }),
      sizeSmall: { '&:not(.MuiInputLabel-shrink)': { transform: 'translate(12px, 6px) scale(1)' } },
      shrink: { transform: 'translate(13px, -9px) scale(0.857)' },
    },
  },
  MuiSelect: { styleOverrides: { select: { minHeight: 20 }, icon: () => ({ color: v.textVariant, right: 6 }) } },
  MuiTextField: { defaultProps: { size: 'small' } },
  MuiFormControl: { defaultProps: { size: 'small' } },
  MuiFormHelperText: { styleOverrides: { root: { margin: '4px 0 0', fontSize: '0.75rem', lineHeight: '16px' } } },
  MuiFormControlLabel: { styleOverrides: { root: { marginLeft: -6, gap: 2 }, label: { fontSize: '0.875rem' } } },
  MuiSwitch: {
    styleOverrides: {
      root: { width: 32, height: 20, padding: 0 },
      switchBase: () => ({
        padding: 2,
        '&.Mui-checked': { transform: 'translateX(12px)', color: v.onPrimary, '& + .MuiSwitch-track': { opacity: 1, backgroundColor: v.primary, border: 0 } },
      }),
      thumb: { width: 16, height: 16, boxShadow: '0 1px 2px rgb(0 0 0 / 0.2)', color: '#ffffff' },
      track: () => ({ borderRadius: 10, opacity: 1, backgroundColor: v.surfaceHighest, border: 0, boxSizing: 'border-box' }),
    },
  },
  MuiCheckbox: { styleOverrides: { root: () => ({ padding: 6, color: v.outline, '& .MuiSvgIcon-root': { fontSize: 18 }, '&.Mui-checked': { color: v.primary } }) } },
  MuiRadio: { styleOverrides: { root: { padding: 6, '& .MuiSvgIcon-root': { fontSize: 18 } } } },
  MuiTabs: { styleOverrides: { root: { minHeight: tokens.density.row }, indicator: () => ({ height: 2, borderRadius: 0, backgroundColor: v.text }) } },
  MuiTab: {
    styleOverrides: {
      root: () => ({
        textTransform: 'none',
        fontWeight: 500,
        fontSize: '0.8125rem',
        letterSpacing: 0,
        minHeight: tokens.density.row,
        minWidth: 0,
        padding: '0 12px',
        color: v.textVariant,
        '&:hover': { color: v.text },
        '&.Mui-selected': { color: v.text },
      }),
    },
  },
}
