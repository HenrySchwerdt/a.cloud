import { describe, expect, test } from 'vitest'
import { argbFromHex, hexFromArgb, themeFromSourceColor, type Scheme } from '@material/material-color-utilities'
import { DARK, LIGHT, SEED, type Roles } from './roles'

const generated = themeFromSourceColor(argbFromHex(SEED))

function pick(scheme: Scheme): Roles {
  const hex = (argb: number) => hexFromArgb(argb)
  return {
    primary: hex(scheme.primary),
    onPrimary: hex(scheme.onPrimary),
    primaryContainer: hex(scheme.primaryContainer),
    onPrimaryContainer: hex(scheme.onPrimaryContainer),
    secondary: hex(scheme.secondary),
    onSecondary: hex(scheme.onSecondary),
    secondaryContainer: hex(scheme.secondaryContainer),
    onSecondaryContainer: hex(scheme.onSecondaryContainer),
    tertiary: hex(scheme.tertiary),
    onTertiary: hex(scheme.onTertiary),
    tertiaryContainer: hex(scheme.tertiaryContainer),
    onTertiaryContainer: hex(scheme.onTertiaryContainer),
    error: hex(scheme.error),
    onError: hex(scheme.onError),
    errorContainer: hex(scheme.errorContainer),
    onErrorContainer: hex(scheme.onErrorContainer),
    success: '#146c2e',
    warning: '#8c5100',
    background: hex(scheme.background),
    onBackground: hex(scheme.onBackground),
    surface: hex(scheme.surface),
    onSurface: hex(scheme.onSurface),
    onSurfaceVariant: hex(scheme.onSurfaceVariant),
    surfaceContainerLowest: hex(scheme.surface),
    surfaceContainerLow: hex(scheme.surface),
    surfaceContainer: hex(scheme.surfaceVariant),
    surfaceContainerHigh: hex(scheme.surfaceVariant),
    surfaceContainerHighest: hex(scheme.surfaceVariant),
    outline: hex(scheme.outline),
    outlineVariant: hex(scheme.outlineVariant),
    divider: hex(scheme.outlineVariant),
    inverseSurface: hex(scheme.inverseSurface),
    inverseOnSurface: hex(scheme.inverseOnSurface),
    inversePrimary: hex(scheme.inversePrimary),
    scrim: hex(scheme.scrim),
  }
}

const WORKSPACE_LIGHT: Partial<Roles> = {
  primary: '#0b57d0',
  onPrimary: '#ffffff',
  primaryContainer: '#d3e3fd',
  onPrimaryContainer: '#041e49',
  secondaryContainer: '#c2e7ff',
  onSecondaryContainer: '#001d35',
  error: '#b3261e',
  errorContainer: '#f9dedc',
  success: '#146c2e',
  warning: '#8c5100',
  background: '#f8fafd',
  onBackground: '#1f1f1f',
  surface: '#ffffff',
  onSurface: '#1f1f1f',
  onSurfaceVariant: '#444746',
  surfaceContainerLowest: '#ffffff',
  surfaceContainerLow: '#f8fafd',
  surfaceContainer: '#f0f4f9',
  surfaceContainerHigh: '#e9eef6',
  surfaceContainerHighest: '#dde3ea',
  outline: '#747775',
  outlineVariant: '#c4c7c5',
  divider: '#e1e3e1',
  inverseSurface: '#303030',
  inverseOnSurface: '#f2f2f2',
  inversePrimary: '#a8c7fa',
}

const WORKSPACE_DARK: Partial<Roles> = {
  primary: '#a8c7fa',
  onPrimary: '#062e6f',
  primaryContainer: '#0842a0',
  onPrimaryContainer: '#d3e3fd',
  secondaryContainer: '#004a77',
  onSecondaryContainer: '#c2e7ff',
  error: '#f2b8b5',
  errorContainer: '#601410',
  success: '#6dd58c',
  warning: '#ffb95c',
  background: '#131314',
  onBackground: '#e3e3e3',
  surface: '#1e1f20',
  onSurface: '#e3e3e3',
  onSurfaceVariant: '#c4c7c5',
  surfaceContainerLowest: '#0e0e0e',
  surfaceContainerLow: '#1b1b1b',
  surfaceContainer: '#282a2c',
  surfaceContainerHigh: '#333537',
  surfaceContainerHighest: '#37393b',
  outline: '#8e918f',
  outlineVariant: '#444746',
  divider: '#37393b',
  inverseSurface: '#e3e3e3',
  inverseOnSurface: '#1f1f1f',
  inversePrimary: '#0b57d0',
}

describe('roles', () => {
  test('light roles equal the generated scheme with the workspace overrides', () => {
    expect(LIGHT).toEqual({ ...pick(generated.schemes.light), ...WORKSPACE_LIGHT })
  })

  test('dark roles equal the generated scheme with the workspace overrides', () => {
    expect(DARK).toEqual({ ...pick(generated.schemes.dark), ...WORKSPACE_DARK })
  })
})
