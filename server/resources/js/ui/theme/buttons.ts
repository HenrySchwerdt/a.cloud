import { RouterLink } from '../RouterLink'
import { tokens } from './tokens'
import { v } from './vars'
import type { Components, Theme } from '@mui/material/styles'

const emphasized = 'cubic-bezier(0.2, 0, 0, 1)'

export const buttons: Components<Theme> = {
  MuiButtonBase: { defaultProps: { LinkComponent: RouterLink } },
  MuiButton: {
    defaultProps: { disableElevation: true },
    styleOverrides: {
      root: {
        borderRadius: tokens.radius.control,
        minHeight: tokens.density.control,
        padding: '0 16px',
        gap: 8,
        transition: `background-color 200ms ${emphasized}, box-shadow 200ms ${emphasized}, border-color 200ms ${emphasized}`,
      },
      sizeSmall: { minHeight: tokens.density.dense, padding: '0 12px', borderRadius: tokens.radius.control },
      text: { padding: '0 12px' },
      outlined: () => ({ borderColor: v.outline, color: v.primary }),
      startIcon: { marginLeft: -4, marginRight: 0 },
    },
  },
  MuiIconButton: {
    styleOverrides: {
      root: () => ({
        padding: 6,
        color: v.textVariant,
        transition: `background-color 200ms ${emphasized}`,
      }),
      sizeSmall: { padding: 4 },
    },
  },
  MuiFab: {
    styleOverrides: {
      root: {
        textTransform: 'none',
        fontWeight: 500,
        letterSpacing: 0,
        boxShadow: 'none',
        transition: `background-color 200ms ${emphasized}`,
        '&:hover, &:active, &.Mui-focusVisible': { boxShadow: 'none' },
      },
      extended: { height: tokens.density.toolbar, minWidth: 96, padding: '0 16px 0 12px', borderRadius: tokens.radius.surface, gap: 8 },
      primary: () => ({ backgroundColor: v.surface, color: v.text, border: `1px solid ${v.outlineVariant}`, '&:hover': { backgroundColor: v.surfaceLow } }),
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
        padding: '0 12px',
        gap: 8,
        borderColor: v.outline,
        color: v.textVariant,
        '&.Mui-selected': {
          backgroundColor: v.secondaryContainer,
          color: v.onSecondaryContainer,
          '&:hover': { backgroundColor: v.secondaryContainer, filter: 'brightness(0.97)' },
        },
      }),
    },
  },
  MuiChip: {
    styleOverrides: {
      root: () => ({
        borderRadius: tokens.radius.chip,
        height: tokens.density.dense,
        fontWeight: 500,
        fontSize: '0.875rem',
        letterSpacing: 0,
        '&.MuiChip-outlined': { borderColor: v.outline, color: v.textVariant },
        '&.MuiChip-clickable:hover': { backgroundColor: v.hover },
      }),
      label: { padding: '0 12px' },
      icon: { marginLeft: 8 },
      deleteIcon: { marginRight: 4 },
    },
  },
  MuiTooltip: {
    defaultProps: { arrow: false, enterDelay: 400 },
    styleOverrides: {
      tooltip: () => ({
        backgroundColor: v.inverseSurface,
        color: v.inverseOnSurface,
        fontSize: '0.75rem',
        lineHeight: '1rem',
        padding: '4px 8px',
        borderRadius: tokens.radius.control,
      }),
    },
  },
}
