import { argbFromHex, hexFromArgb, themeFromSourceColor, type Scheme } from '@material/material-color-utilities'

export const SEED = '#0b57d0'

export type Roles = {
  primary: string
  onPrimary: string
  primaryContainer: string
  onPrimaryContainer: string
  secondary: string
  onSecondary: string
  secondaryContainer: string
  onSecondaryContainer: string
  tertiary: string
  onTertiary: string
  tertiaryContainer: string
  onTertiaryContainer: string
  error: string
  onError: string
  errorContainer: string
  onErrorContainer: string
  success: string
  warning: string
  background: string
  onBackground: string
  surface: string
  onSurface: string
  onSurfaceVariant: string
  surfaceContainerLowest: string
  surfaceContainerLow: string
  surfaceContainer: string
  surfaceContainerHigh: string
  surfaceContainerHighest: string
  outline: string
  outlineVariant: string
  divider: string
  inverseSurface: string
  inverseOnSurface: string
  inversePrimary: string
  scrim: string
}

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

export const LIGHT: Roles = { ...pick(generated.schemes.light), ...WORKSPACE_LIGHT }
export const DARK: Roles = { ...pick(generated.schemes.dark), ...WORKSPACE_DARK }

export type FileTypeColors = Record<'folder' | 'pdf' | 'doc' | 'sheet' | 'slides' | 'image' | 'video' | 'audio' | 'archive' | 'code' | 'text' | 'file', string>

export const TYPE_LIGHT: FileTypeColors = {
  folder: '#5f6368',
  pdf: '#d93025',
  doc: '#1a73e8',
  sheet: '#188038',
  slides: '#e37400',
  image: '#c2185b',
  video: '#b3261e',
  audio: '#7b3ff2',
  archive: '#6d4c41',
  code: '#00796b',
  text: '#5f6368',
  file: '#5f6368',
}

export const TYPE_DARK: FileTypeColors = {
  folder: '#c4c7c5',
  pdf: '#f28b82',
  doc: '#8ab4f8',
  sheet: '#81c995',
  slides: '#fdc069',
  image: '#f48fb1',
  video: '#f28b82',
  audio: '#c4a8ff',
  archive: '#d7b8a8',
  code: '#80cbc4',
  text: '#bdc1c6',
  file: '#bdc1c6',
}
