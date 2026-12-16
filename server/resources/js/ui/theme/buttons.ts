import { RouterLink } from '../RouterLink'
import { tokens } from './tokens'
import { v } from './vars'
import type { Components, Theme } from '@mui/material/styles'

const emphasized = 'cubic-bezier(0.2, 0, 0, 1)'
const quick = `background-color 120ms ${emphasized}, box-shadow 120ms ${emphasized}, border-color 120ms ${emphasized}`
const ring = { outline: 'none', boxShadow: `0 0 0 2px ${v.surface}, 0 0 0 4px ${v.ring}` }

export const buttons: Components<Theme> = {
  MuiButtonBase: { defaultProps: { LinkComponent: RouterLink, disableRipple: true } },
  MuiButton: {
    defaultProps: { disableElevation: true },
    styleOverrides: {
      root: {
        borderRadius: tokens.radius.control,
        height: tokens.density.control,
        minHeight: tokens.density.control,
        minWidth: 0,
        padding: '0 12px',
        gap: 6,
        fontSize: '0.8125rem',
        fontWeight: 500,
        lineHeight: '20px',
        whiteSpace: 'nowrap',
        flexShrink: 0,
        transition: quick,
        '&.Mui-focusVisible': ring,
        '&.MuiButton-fullWidth': { flexShrink: 1 },
      },
      sizeSmall: { height: tokens.density.dense, minHeight: tokens.density.dense, padding: '0 8px', borderRadius: tokens.radius.control },
      text: ({ ownerState }) => ({ padding: '0 8px', ...(ownerState.color === 'error' ? {} : { color: v.text }), '&:hover': { backgroundColor: v.hover } }),
      contained: { '&:hover': { filter: 'brightness(0.94)' } },
      outlined: ({ ownerState }) => ({ borderColor: v.outline, backgroundColor: v.surface, ...(ownerState.color === 'error' ? {} : { color: v.text }), '&:hover': { borderColor: v.outline, backgroundColor: v.surfaceLow } }),
      startIcon: { marginLeft: -2, marginRight: 0 },
      endIcon: { marginRight: -2, marginLeft: 0 },
    },
  },
  MuiIconButton: {
    styleOverrides: {
      root: () => ({
        width: tokens.density.control,
        height: tokens.density.control,
        padding: 0,
        borderRadius: tokens.radius.control,
        color: v.textVariant,
        transition: quick,
        '&:hover': { backgroundColor: v.hover, color: v.text },
        '&.Mui-focusVisible': ring,
      }),
      sizeSmall: { width: tokens.density.dense, height: tokens.density.dense },
      sizeLarge: { width: 40, height: 40 },
    },
  },
  MuiFab: {
    styleOverrides: {
      root: {
        textTransform: 'none',
        fontWeight: 500,
        letterSpacing: 0,
        boxShadow: 'none',
        transition: quick,
        '&:hover, &:active, &.Mui-focusVisible': { boxShadow: 'none' },
      },
      extended: {
        height: tokens.density.control,
        minHeight: tokens.density.control,
        minWidth: 0,
        padding: '0 12px 0 8px',
        borderRadius: tokens.radius.control,
        gap: 6,
        fontSize: '0.8125rem',
        '@media (pointer: coarse)': { height: tokens.density.touch, padding: '0 16px 0 12px' },
      },
      primary: () => ({ backgroundColor: v.surface, color: v.text, border: `1px solid ${v.outline}`, '&:hover': { backgroundColor: v.surfaceLow } }),
    },
  },
  MuiToggleButtonGroup: {
    styleOverrides: {
      root: { borderRadius: tokens.radius.control, '& .MuiToggleButtonGroup-grouped': { borderRadius: 0 } },
      grouped: {
        '&:first-of-type': { borderRadius: `${tokens.radius.control}px 0 0 ${tokens.radius.control}px` },
        '&:last-of-type': { borderRadius: `0 ${tokens.radius.control}px ${tokens.radius.control}px 0` },
      },
    },
  },
  MuiToggleButton: {
    styleOverrides: {
      root: () => ({
        textTransform: 'none',
        height: tokens.density.control,
        padding: '0 10px',
        gap: 6,
        fontSize: '0.8125rem',
        fontWeight: 500,
        borderColor: v.outline,
        color: v.textVariant,
        '&:hover': { backgroundColor: v.hover },
        '&.Mui-selected': {
          backgroundColor: v.secondaryContainer,
          color: v.text,
          '&:hover': { backgroundColor: v.secondaryContainer },
        },
      }),
      sizeSmall: { height: tokens.density.dense, padding: '0 8px' },
    },
  },
  MuiChip: {
    styleOverrides: {
      root: () => ({
        borderRadius: tokens.radius.chip,
        height: tokens.density.chip,
        fontWeight: 500,
        fontSize: '0.75rem',
        letterSpacing: 0,
        backgroundColor: v.surfaceContainer,
        color: v.textVariant,
        '&.MuiChip-outlined': { borderColor: v.outline, color: v.textVariant, backgroundColor: v.surface },
        '&.MuiChip-clickable:hover': { backgroundColor: v.surfaceHigh },
        '&.MuiChip-outlined.MuiChip-clickable:hover': { backgroundColor: v.hover },
        '&.Mui-focusVisible': ring,
      }),
      sizeMedium: { height: tokens.density.control, fontSize: '0.8125rem', borderRadius: tokens.radius.control, '& .MuiChip-label': { padding: '0 10px' } },
      label: { padding: '0 6px' },
      icon: { marginLeft: 6, marginRight: -2, fontSize: 14, color: 'inherit' },
      avatar: { width: 16, height: 16, marginLeft: 4, marginRight: -2, fontSize: 9 },
      deleteIcon: { marginRight: 4, fontSize: 16 },
    },
  },
  MuiTooltip: {
    defaultProps: { arrow: false, enterDelay: 500, enterNextDelay: 200 },
    styleOverrides: {
      tooltip: () => ({
        backgroundColor: v.inverseSurface,
        color: v.inverseOnSurface,
        fontSize: '0.75rem',
        fontWeight: 500,
        lineHeight: '1rem',
        padding: '4px 8px',
        borderRadius: tokens.radius.chip,
      }),
    },
  },
}
