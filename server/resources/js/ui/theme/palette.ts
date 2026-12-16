import type { PaletteOptions } from '@mui/material/styles'
import { DARK, LIGHT, TYPE_DARK, TYPE_LIGHT, type FileTypeColors, type Roles } from './roles'
import { SIGNAL_DARK, SIGNAL_LIGHT } from './signal'

const NEUTRAL_LIGHT: Partial<Roles> = {
  primary: '#5e6ad2',
  onPrimary: '#ffffff',
  inversePrimary: '#aab1f2',
  background: '#fbfbfa',
  surface: '#ffffff',
  onSurface: '#1f2023',
  onSurfaceVariant: '#5f6168',
  primaryContainer: '#eef0fc',
  onPrimaryContainer: '#3a44a8',
  secondaryContainer: '#efefed',
  onSecondaryContainer: '#1f2023',
  errorContainer: '#fbe9e7',
  surfaceContainerLowest: '#ffffff',
  surfaceContainerLow: '#fbfbfa',
  surfaceContainer: '#f4f4f2',
  surfaceContainerHigh: '#efefed',
  surfaceContainerHighest: '#e7e7e4',
  outline: '#dcdcd8',
  outlineVariant: '#e9e9e7',
  divider: '#e9e9e7',
  inverseSurface: '#1f2023',
  inverseOnSurface: '#f4f4f2',
}

const NEUTRAL_DARK: Partial<Roles> = {
  primary: '#9aa2f0',
  onPrimary: '#1a1f5c',
  inversePrimary: '#5e6ad2',
  background: '#18191b',
  surface: '#1d1e21',
  onSurface: '#e6e6e7',
  onSurfaceVariant: '#a3a5ab',
  primaryContainer: '#2a2f55',
  onPrimaryContainer: '#d6d9fb',
  secondaryContainer: '#2a2b2f',
  onSecondaryContainer: '#e3e3e3',
  surfaceContainerLowest: '#0f1012',
  surfaceContainerLow: '#17181b',
  surfaceContainer: '#212328',
  surfaceContainerHigh: '#2a2c32',
  surfaceContainerHighest: '#33353b',
  outline: '#3f4147',
  outlineVariant: '#2e3035',
  divider: '#2b2d31',
}

function alpha(rgb: string, value: number): string {
  return `rgb(${rgb} / ${value})`
}

function build(roles: Roles, types: FileTypeColors, mode: 'light' | 'dark'): PaletteOptions {
  const ink = mode === 'light' ? '31 32 35' : '230 230 231'
  return {
    mode,
    primary: { main: roles.primary, contrastText: roles.onPrimary },
    secondary: { main: roles.secondary, contrastText: roles.onSecondary },
    error: { main: roles.error, contrastText: roles.onError },
    warning: { main: mode === 'light' ? '#b7790b' : SIGNAL_DARK.amber, contrastText: '#ffffff' },
    info: { main: roles.primary, contrastText: roles.onPrimary },
    success: { main: mode === 'light' ? SIGNAL_LIGHT.green : SIGNAL_DARK.green, contrastText: '#ffffff' },
    background: { default: roles.background, paper: roles.surface },
    text: { primary: roles.onSurface, secondary: roles.onSurfaceVariant, disabled: alpha(ink, 0.38) },
    textSubtle: mode === 'light' ? '#8b8d93' : '#7c7e85',
    divider: roles.divider,
    action: {
      active: roles.onSurfaceVariant,
      hover: alpha(ink, 0.05),
      hoverOpacity: 0.05,
      focus: alpha(ink, 0.08),
      focusOpacity: 0.08,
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
    signal: mode === 'light' ? SIGNAL_LIGHT : SIGNAL_DARK,
  }
}

export const lightPalette = build({ ...LIGHT, ...NEUTRAL_LIGHT }, TYPE_LIGHT, 'light')
export const darkPalette = build({ ...DARK, ...NEUTRAL_DARK }, TYPE_DARK, 'dark')
