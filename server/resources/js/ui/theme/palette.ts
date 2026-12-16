import type { PaletteOptions } from '@mui/material/styles'
import { DARK, LIGHT, TYPE_DARK, TYPE_LIGHT, type FileTypeColors, type Roles } from './roles'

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

export const lightPalette = build(LIGHT, TYPE_LIGHT, 'light')
export const darkPalette = build(DARK, TYPE_DARK, 'dark')
