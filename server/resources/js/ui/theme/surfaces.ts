import { v } from './vars'
import type { Components, Theme } from '@mui/material/styles'

export const surfaces: Components<Theme> = {
  MuiCssBaseline: {
    styleOverrides: () => ({
      html: { height: '100%' },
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
        backgroundColor: v.surfaceHigh,
        boxShadow: theme.shadows[3],
        '&.MuiDialog-paperFullScreen': { borderRadius: 0 },
      }),
    },
  },
  MuiDialogTitle: { styleOverrides: { root: { fontSize: '1.5rem', lineHeight: '2rem', fontWeight: 400, padding: '24px 24px 16px' } } },
  MuiDialogContent: { styleOverrides: { root: { padding: '0 24px 8px' } } },
  MuiDialogActions: { styleOverrides: { root: { padding: '16px 24px 24px', gap: 8 } } },
  MuiMenu: {
    styleOverrides: {
      paper: ({ theme }) => ({
        borderRadius: 4,
        backgroundColor: v.surfaceContainer,
        boxShadow: theme.shadows[3],
        minWidth: 200,
      }),
      list: { padding: '8px 0' },
    },
  },
  MuiMenuItem: {
    styleOverrides: {
      root: () => ({
        minHeight: 40,
        '@media (min-width: 600px)': { minHeight: 40 },
        padding: '0 16px',
        gap: 12,
        fontSize: '0.875rem',
        color: v.text,
        '& .MuiListItemIcon-root': { minWidth: 0, color: v.textVariant },
      }),
    },
  },
  MuiPopover: { styleOverrides: { paper: { borderRadius: 4 } } },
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
