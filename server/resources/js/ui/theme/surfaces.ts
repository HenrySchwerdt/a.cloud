import { rootVars } from './cssVars'
import { SHADOW } from './elevation'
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
    styleOverrides: { root: () => ({ backgroundColor: v.background, color: v.text, borderBottom: `1px solid ${v.divider}` }) },
  },
  MuiToolbar: {
    styleOverrides: { root: { '&.MuiToolbar-regular': { minHeight: 'var(--topbar-height)' } } },
  },
  MuiDrawer: {
    styleOverrides: { paper: () => ({ backgroundColor: v.background, borderRight: `1px solid ${v.divider}` }) },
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
        boxShadow: SHADOW.dialog,
        ...theme.applyStyles('dark', { backgroundColor: v.surfaceHigh }),
        '&.MuiDialog-paperFullScreen': { borderRadius: 0 },
      }),
    },
  },
  MuiBackdrop: { styleOverrides: { root: { '&:not(.MuiBackdrop-invisible)': { backgroundColor: 'rgb(0 0 0 / 0.24)' } } } },
  MuiDialogTitle: { styleOverrides: { root: { fontSize: '1rem', lineHeight: '1.5rem', fontWeight: 600, padding: '16px 20px 8px' } } },
  MuiDialogContent: { styleOverrides: { root: { padding: '8px 20px', display: 'flex', flexDirection: 'column', gap: 16, '&.MuiDialogContent-root': { paddingTop: 8 }, '& .MuiTextField-root:first-of-type, & .MuiFormControl-root:first-of-type': { marginTop: 4 } } } },
  MuiDialogActions: { styleOverrides: { root: { padding: '12px 20px 16px', gap: 8, '& > :not(style) ~ :not(style)': { marginLeft: 0 } } } },
  MuiMenu: {
    defaultProps: { transitionDuration: tokens.motion.open },
    styleOverrides: {
      paper: ({ theme }) => ({
        borderRadius: tokens.radius.menu,
        backgroundColor: v.surface,
        boxShadow: SHADOW.menu,
        minWidth: 180,
        ...theme.applyStyles('dark', { backgroundColor: v.surfaceHigh }),
      }),
      list: { padding: `${tokens.space.surfacePadding}px 0` },
    },
  },
  MuiMenuItem: {
    styleOverrides: {
      root: () => ({
        minHeight: tokens.density.control,
        '@media (min-width: 600px)': { minHeight: tokens.density.control },
        '@media (pointer: coarse)': { minHeight: tokens.density.touch, '@media (min-width: 600px)': { minHeight: tokens.density.touch } },
        margin: '0 4px',
        borderRadius: tokens.radius.chip,
        padding: `0 ${tokens.space.itemInset}px`,
        gap: tokens.space.itemInset,
        '& .MuiListItemText-root': { marginBlock: 0 },
        '& .MuiListItemText-primary': { fontWeight: 400, letterSpacing: 0, fontSize: '0.8125rem' },
        fontSize: '0.8125rem',
        color: v.text,
        '& .MuiListItemIcon-root': { minWidth: 0, color: v.textVariant, '& .MuiSvgIcon-root': { fontSize: 16 } },
        '&:hover': { backgroundColor: v.hover },
        '&.Mui-selected, &.Mui-selected:hover': { backgroundColor: v.secondaryContainer, color: v.text },
        '&.Mui-selected .MuiListItemIcon-root, &.Mui-selected .MuiTypography-root': { color: 'inherit' },
        '&.Mui-focusVisible': { backgroundColor: v.hover },
        '&.Mui-selected.Mui-focusVisible': { backgroundColor: v.secondaryContainer },
      }),
    },
  },
  MuiPopover: {
    defaultProps: { transitionDuration: tokens.motion.open },
    styleOverrides: {
      paper: ({ theme }) => ({
        borderRadius: tokens.radius.menu,
        backgroundColor: v.surface,
        boxShadow: SHADOW.menu,
        ...theme.applyStyles('dark', { backgroundColor: v.surfaceHigh }),
      }),
    },
  },
  MuiAlert: {
    defaultProps: { variant: 'outlined' },
    styleOverrides: {
      root: () => ({
        borderRadius: tokens.radius.surface,
        padding: '2px 12px',
        alignItems: 'center',
        fontSize: '0.8125rem',
        '&.MuiAlert-outlined': { color: v.text, backgroundColor: v.surface, borderColor: v.outlineVariant },
        '& .MuiAlert-icon': { color: v.textVariant, padding: '7px 0', marginRight: 8, fontSize: 18 },
        '& .MuiAlert-message': { padding: '7px 0' },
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
        minHeight: tokens.density.dense,
        padding: '0 8px',
        gap: 8,
        fontSize: '0.8125rem',
        color: v.text,
        '& .MuiListItemIcon-root': { color: v.textVariant },
        '& .MuiListItemText-primary': { fontSize: '0.8125rem' },
        '&:hover': { backgroundColor: v.hover },
        '&.Mui-selected': {
          backgroundColor: v.secondaryContainer,
          color: v.text,
          '&:hover': { backgroundColor: v.secondaryContainer },
          '& .MuiListItemIcon-root': { color: v.text },
          '& .MuiListItemText-primary': { fontWeight: 500 },
        },
        '@media (pointer: coarse)': { minHeight: tokens.density.touch },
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
        borderRadius: tokens.radius.control,
        backgroundColor: v.inverseSurface,
        color: v.inverseOnSurface,
        boxShadow: theme.shadows[9],
        fontSize: '0.8125rem',
        minWidth: 288,
        padding: '6px 8px 6px 16px',
      }),
      action: { marginRight: 0 },
    },
  },
  MuiAvatar: { styleOverrides: { root: { fontSize: '0.75rem', fontWeight: 600 } } },
  MuiBreadcrumbs: { styleOverrides: { separator: { marginLeft: 4, marginRight: 4 } } },
  MuiSkeleton: { styleOverrides: { root: () => ({ backgroundColor: v.surfaceHigh }) } },
}
