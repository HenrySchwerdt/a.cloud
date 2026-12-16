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

export const LIGHT: Roles = {
  primary: '#0b57d0',
  onPrimary: '#ffffff',
  primaryContainer: '#d3e3fd',
  onPrimaryContainer: '#041e49',
  secondary: '#585e71',
  onSecondary: '#ffffff',
  secondaryContainer: '#c2e7ff',
  onSecondaryContainer: '#001d35',
  tertiary: '#735471',
  onTertiary: '#ffffff',
  tertiaryContainer: '#fed7f9',
  onTertiaryContainer: '#2b122b',
  error: '#b3261e',
  onError: '#ffffff',
  errorContainer: '#f9dedc',
  onErrorContainer: '#410002',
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
  scrim: '#000000',
}

export const DARK: Roles = {
  primary: '#a8c7fa',
  onPrimary: '#062e6f',
  primaryContainer: '#0842a0',
  onPrimaryContainer: '#d3e3fd',
  secondary: '#c0c6dd',
  onSecondary: '#2a3042',
  secondaryContainer: '#004a77',
  onSecondaryContainer: '#c2e7ff',
  tertiary: '#e1bbdd',
  onTertiary: '#412741',
  tertiaryContainer: '#5a3d59',
  onTertiaryContainer: '#fed7f9',
  error: '#f2b8b5',
  onError: '#690005',
  errorContainer: '#601410',
  onErrorContainer: '#ffb4ab',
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
  scrim: '#000000',
}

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
