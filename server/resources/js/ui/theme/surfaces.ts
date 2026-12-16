import { rootVars } from './cssVars'
import { tokens } from './tokens'
import { v } from './vars'
import type { Components, Theme } from '@mui/material/styles'

export const surfaces: Components<Theme> = {
  MuiCssBaseline: {
    styleOverrides: () => ({
      ':root': rootVars,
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
        borderRadius: tokens.radius.surface,
        backgroundColor: v.surface,
        border: `1px solid ${v.divider}`,
        transition: 'background-color 200ms cubic-bezier(0.2, 0, 0, 1), border-color 200ms cubic-bezier(0.2, 0, 0, 1)',
      }),
    },
  },
  MuiDialog: {
    styleOverrides: {
      paper: ({ theme }) => ({
        borderRadius: tokens.radius.dialog,
        backgroundColor: v.surface,
        boxShadow: theme.shadows[3],
        ...theme.applyStyles('dark', { backgroundColor: v.surfaceHigh }),
        '&.MuiDialog-paperFullScreen': { borderRadius: 0 },
      }),
    },
  },
  MuiDialogTitle: { styleOverrides: { root: { fontSize: '1.25rem', lineHeight: '1.75rem', fontWeight: 500, padding: '20px 24px 12px' } } },
  MuiDialogContent: { styleOverrides: { root: { padding: '8px 24px', display: 'flex', flexDirection: 'column', gap: 16, '&.MuiDialogContent-root': { paddingTop: 8 }, '& .MuiTextField-root:first-of-type, & .MuiFormControl-root:first-of-type': { marginTop: 4 } } } },
  MuiDialogActions: { styleOverrides: { root: { padding: '8px 16px 16px', gap: 8 } } },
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
  MuiAlert: {
    defaultProps: { variant: 'outlined' },
    styleOverrides: {
      root: () => ({
        borderRadius: tokens.radius.surface,
        padding: '4px 12px',
        alignItems: 'center',
        fontSize: '0.875rem',
        '&.MuiAlert-outlined': { color: v.text, backgroundColor: v.surface, borderColor: v.outlineVariant },
        '& .MuiAlert-icon': { color: v.textVariant, padding: '7px 0', marginRight: 12 },
        '& .MuiAlert-message': { padding: '8px 0' },
        '& .MuiAlert-action': { padding: 0, marginRight: 0, alignItems: 'center' },
      }),
    },
  },
  MuiDivider: { styleOverrides: { root: () => ({ borderColor: v.divider }) } },
  MuiListItemIcon: { styleOverrides: { root: { minWidth: 0 } } },
  MuiListItem: { styleOverrides: { root: { '& > .MuiListItemIcon-root': { marginRight: 12, alignSelf: 'center' }, '& .MuiListItemText-root': { marginTop: 0, marginBottom: 0 } } } },
  MuiListItemButton: {
    styleOverrides: {
      root: () => ({
        borderRadius: tokens.radius.control,
        minHeight: tokens.density.control,
        padding: '0 12px',
        gap: 12,
        '&.Mui-selected': {
          backgroundColor: v.secondaryContainer,
          color: v.onSecondaryContainer,
          '&:hover': { backgroundColor: v.secondaryContainer },
          '& .MuiListItemIcon-root': { color: v.primary },
          '& .MuiListItemText-primary': { fontWeight: 500 },
        },
      }),
    },
  },
  MuiLinearProgress: {
    styleOverrides: {
      root: () => ({ height: 3, borderRadius: 3, backgroundColor: v.surfaceHighest }),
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
