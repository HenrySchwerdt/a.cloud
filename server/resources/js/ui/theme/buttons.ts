import { RouterLink } from '../RouterLink'
import { v } from './vars'
import type { Components, Theme } from '@mui/material/styles'

const emphasized = 'cubic-bezier(0.2, 0, 0, 1)'

export const buttons: Components<Theme> = {
  MuiButtonBase: { defaultProps: { LinkComponent: RouterLink } },
  MuiButton: {
    defaultProps: { disableElevation: true },
    styleOverrides: {
      root: {
        borderRadius: 20,
        minHeight: 40,
        padding: '0 24px',
        gap: 8,
        transition: `background-color 200ms ${emphasized}, box-shadow 200ms ${emphasized}, border-color 200ms ${emphasized}`,
      },
      sizeSmall: { minHeight: 32, padding: '0 16px', borderRadius: 16 },
      text: { padding: '0 12px' },
      outlined: () => ({ borderColor: v.outline, color: v.primary }),
      startIcon: { marginLeft: -4, marginRight: 0 },
    },
  },
  MuiIconButton: {
    styleOverrides: {
      root: () => ({
        padding: 8,
        color: v.textVariant,
        transition: `background-color 200ms ${emphasized}`,
      }),
      sizeSmall: { padding: 6 },
    },
  },
  MuiFab: {
    styleOverrides: {
      root: ({ theme }) => ({
        textTransform: 'none',
        fontWeight: 500,
        letterSpacing: '0.1px',
        boxShadow: theme.shadows[1],
        transition: `box-shadow 200ms ${emphasized}, background-color 200ms ${emphasized}`,
        '&:hover': { boxShadow: theme.shadows[3] },
      }),
      extended: { height: 56, minWidth: 112, padding: '0 24px 0 16px', borderRadius: 16, gap: 12 },
      primary: () => ({ backgroundColor: v.surface, color: v.text, '&:hover': { backgroundColor: v.surfaceLow } }),
    },
  },
  MuiToggleButtonGroup: {
    styleOverrides: {
      root: { borderRadius: 20, '& .MuiToggleButtonGroup-grouped': { borderRadius: 0 } },
      grouped: {
        '&:first-of-type': { borderRadius: '20px 0 0 20px' },
        '&:last-of-type': { borderRadius: '0 20px 20px 0' },
      },
    },
  },
  MuiToggleButton: {
    styleOverrides: {
      root: () => ({
        textTransform: 'none',
        height: 40,
        padding: '0 14px',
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
        borderRadius: 8,
        height: 32,
        fontWeight: 500,
        fontSize: '0.875rem',
        letterSpacing: '0.1px',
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
        borderRadius: 4,
      }),
    },
  },
}
