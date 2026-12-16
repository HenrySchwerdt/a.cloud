import { tokens } from './tokens'
import { v } from './vars'
import type { Components, Theme } from '@mui/material/styles'

export const surfaces: Components<Theme> = {
  MuiCssBaseline: {
    styleOverrides: () => ({
      html: { height: '100%' },
      '@media (pointer: fine)': { 'html:root': { '--topbar-height': '56px' } },
      body: { height: '100%', backgroundColor: v.background, overscrollBehavior: 'none' },
      '#app': { height: '100%' },
    }),
  },
  MuiTypography: {
    defaultProps: { variantMapping: { subtitle1: 'p', subtitle2: 'p', body1: 'p', body2: 'p', inherit: 'p' } },
  },
  MuiPaper: {
    styleOverrides: { root: { backgroundImage: 'none' } },
  },
  MuiAppBar: {
    defaultProps: { elevation: 0, color: 'inherit' },
    styleOverrides: { root: () => ({ backgroundColor: v.background, color: v.text }) },
  },
  MuiToolbar: {
    styleOverrides: { root: { '&.MuiToolbar-regular': { minHeight: 'var(--topbar-height)' } } },
  },
  MuiDrawer: {
    styleOverrides: { paper: () => ({ backgroundColor: v.background, borderRight: 0 }) },
  },
  MuiCard: {
    defaultProps: { elevation: 0 },
    styleOverrides: {
      root: () => ({
        borderRadius: 12,
        backgroundColor: v.surfaceContainer,
        border: `1px solid transparent`,
        transition: 'background-color 200ms cubic-bezier(0.2, 0, 0, 1), border-color 200ms cubic-bezier(0.2, 0, 0, 1)',
      }),
    },
  },
  MuiDialog: {
    styleOverrides: {
      paper: ({ theme }) => ({
        borderRadius: 28,
        backgroundColor: v.surface,
        boxShadow: theme.shadows[3],
        ...theme.applyStyles('dark', { backgroundColor: v.surfaceHigh }),
        '&.MuiDialog-paperFullScreen': { borderRadius: 0 },
      }),
    },
  },
  MuiDialogTitle: { styleOverrides: { root: { fontSize: '1.5rem', lineHeight: '2rem', fontWeight: 400, padding: '24px 24px 16px' } } },
  MuiDialogContent: { styleOverrides: { root: { padding: '8px 24px 8px' } } },
  MuiDialogActions: { styleOverrides: { root: { padding: '16px 24px 24px', gap: 8 } } },
  MuiMenu: {
    defaultProps: { transitionDuration: tokens.motion.open },
    styleOverrides: {
      paper: ({ theme }) => ({
        borderRadius: tokens.radius.surface,
        backgroundColor: v.surface,
        boxShadow: theme.shadows[tokens.elevation.surface],
        minWidth: 160,
        ...theme.applyStyles('dark', { backgroundColor: v.surfaceHigh }),
      }),
      list: { padding: `${tokens.space.surfacePadding}px 0` },
    },
  },
  MuiMenuItem: {
    styleOverrides: {
      root: () => ({
        minHeight: tokens.density.dense,
        '@media (min-width: 600px)': { minHeight: tokens.density.dense },
        '@media (pointer: coarse)': { minHeight: tokens.density.touch, '@media (min-width: 600px)': { minHeight: tokens.density.touch } },
        padding: `0 ${tokens.space.itemInset}px`,
        gap: tokens.space.itemInset,
        '& .MuiListItemText-root': { marginBlock: 0 },
        '& .MuiListItemText-primary': { fontWeight: 400, letterSpacing: 0 },
        fontSize: '0.875rem',
        color: v.text,
        '& .MuiListItemIcon-root': { minWidth: 0, color: v.textVariant },
        '&.Mui-selected, &.Mui-selected:hover': { backgroundColor: v.secondaryContainer, color: v.onSecondaryContainer },
        '&.Mui-selected .MuiListItemIcon-root, &.Mui-selected .MuiTypography-root': { color: 'inherit' },
        '&.Mui-focusVisible': { backgroundColor: v.hover },
        '&.Mui-selected.Mui-focusVisible': { backgroundColor: v.secondaryContainer, outline: `2px solid ${v.primary}`, outlineOffset: -2 },
      }),
    },
  },
  MuiPopover: {
    defaultProps: { transitionDuration: tokens.motion.open },
    styleOverrides: {
      paper: ({ theme }) => ({
        borderRadius: tokens.radius.surface,
        backgroundColor: v.surface,
        boxShadow: theme.shadows[tokens.elevation.surface],
        ...theme.applyStyles('dark', { backgroundColor: v.surfaceHigh }),
      }),
    },
  },
  MuiDivider: { styleOverrides: { root: () => ({ borderColor: v.divider }) } },
  MuiListItemIcon: { styleOverrides: { root: { minWidth: 0 } } },
  MuiListItemButton: {
    styleOverrides: {
      root: () => ({
        borderRadius: 100,
        minHeight: 36,
        padding: '0 12px 0 12px',
        gap: 16,
        '&.Mui-selected': {
          backgroundColor: v.secondaryContainer,
          color: v.onSecondaryContainer,
          '&:hover': { backgroundColor: v.secondaryContainer },
          '& .MuiListItemIcon-root': { color: v.onSecondaryContainer },
          '& .MuiListItemText-primary': { fontWeight: 500 },
        },
      }),
    },
  },
  MuiLinearProgress: {
    styleOverrides: {
      root: () => ({ height: 4, borderRadius: 4, backgroundColor: v.surfaceHighest }),
      bar: { borderRadius: 4 },
    },
  },
  MuiSnackbarContent: {
    styleOverrides: {
      root: ({ theme }) => ({
        borderRadius: 4,
        backgroundColor: v.inverseSurface,
        color: v.inverseOnSurface,
        boxShadow: theme.shadows[3],
        fontSize: '0.875rem',
        minWidth: 288,
        padding: '6px 8px 6px 16px',
      }),
      action: { marginRight: 0 },
    },
  },
  MuiAvatar: { styleOverrides: { root: { fontSize: '0.875rem', fontWeight: 500 } } },
  MuiBreadcrumbs: { styleOverrides: { separator: { marginLeft: 4, marginRight: 4 } } },
  MuiSkeleton: { styleOverrides: { root: () => ({ backgroundColor: v.surfaceHigh }) } },
}
