import type { PaletteOptions } from '@mui/material/styles'
import { DARK, LIGHT, TYPE_DARK, TYPE_LIGHT, type FileTypeColors, type Roles } from './roles'

const NEUTRAL_LIGHT: Partial<Roles> = {
  background: '#f5f6f8',
  surface: '#ffffff',
  primaryContainer: '#e7eefb',
  onPrimaryContainer: '#0b3b8c',
  secondaryContainer: '#e9edf3',
  onSecondaryContainer: '#1f1f1f',
  errorContainer: '#fbe9e7',
  surfaceContainerLowest: '#ffffff',
  surfaceContainerLow: '#fafbfc',
  surfaceContainer: '#f3f4f6',
  surfaceContainerHigh: '#eceef1',
  surfaceContainerHighest: '#e3e6ea',
  outline: '#9aa0a8',
  outlineVariant: '#d5d9de',
  divider: '#e2e5e9',
}

const NEUTRAL_DARK: Partial<Roles> = {
  background: '#121316',
  surface: '#1a1b1f',
  primaryContainer: '#1c2b47',
  onPrimaryContainer: '#d3e3fd',
  secondaryContainer: '#2a2d33',
  onSecondaryContainer: '#e3e3e3',
  surfaceContainerLowest: '#0f1012',
  surfaceContainerLow: '#17181b',
  surfaceContainer: '#212328',
  surfaceContainerHigh: '#2a2c32',
  surfaceContainerHighest: '#33353b',
  outline: '#868a92',
  outlineVariant: '#3d4047',
  divider: '#2e3036',
}

function alpha(rgb: string, value: number): string {
  return `rgb(${rgb} / ${value})`
}

function build(roles: Roles, types: FileTypeColors, mode: 'light' | 'dark'): PaletteOptions {
  const ink = mode === 'light' ? '31 31 31' : '227 227 227'
  return {
    mode,
    primary: { main: roles.primary, contrastText: roles.onPrimary },
    secondary: { main: roles.secondary, contrastText: roles.onSecondary },
    error: { main: roles.error, contrastText: roles.onError },
    warning: { main: roles.warning, contrastText: '#ffffff' },
    info: { main: roles.primary, contrastText: roles.onPrimary },
    success: { main: roles.success, contrastText: '#ffffff' },
    background: { default: roles.background, paper: roles.surface },
    text: { primary: roles.onSurface, secondary: roles.onSurfaceVariant, disabled: alpha(ink, 0.38) },
    divider: roles.divider,
    action: {
      active: roles.onSurfaceVariant,
      hover: alpha(ink, 0.08),
      hoverOpacity: 0.08,
      focus: alpha(ink, 0.1),
      focusOpacity: 0.1,
      selected: roles.secondaryContainer,
      selectedOpacity: 1,
      disabled: alpha(ink, 0.38),
      disabledBackground: alpha(ink, 0.12),
      disabledOpacity: 0.38,
    },
    surfaceContainerLowest: roles.surfaceContainerLowest,
    surfaceContainerLow: roles.surfaceContainerLow,
    surfaceContainer: roles.surfaceContainer,
    surfaceContainerHigh: roles.surfaceContainerHigh,
    surfaceContainerHighest: roles.surfaceContainerHighest,
    outline: roles.outline,
    outlineVariant: roles.outlineVariant,
    secondaryContainer: { main: roles.secondaryContainer, contrastText: roles.onSecondaryContainer },
    primaryContainer: { main: roles.primaryContainer, contrastText: roles.onPrimaryContainer },
    errorContainer: { main: roles.errorContainer, contrastText: roles.onErrorContainer },
    inverse: { surface: roles.inverseSurface, onSurface: roles.inverseOnSurface, primary: roles.inversePrimary },
    fileType: types,
  }
}

export const lightPalette = build({ ...LIGHT, ...NEUTRAL_LIGHT }, TYPE_LIGHT, 'light')
export const darkPalette = build({ ...DARK, ...NEUTRAL_DARK }, TYPE_DARK, 'dark')
