import type { FileTypeColors } from './roles'
import type { SignalColors } from './signal'

declare module '@mui/material/styles' {
  interface Palette {
    surfaceContainerLowest: string
    surfaceContainerLow: string
    surfaceContainer: string
    surfaceContainerHigh: string
    surfaceContainerHighest: string
    outline: string
    outlineVariant: string
    secondaryContainer: { main: string; contrastText: string }
    primaryContainer: { main: string; contrastText: string }
    errorContainer: { main: string; contrastText: string }
    inverse: { surface: string; onSurface: string; primary: string }
    fileType: FileTypeColors
    textSubtle: string
    signal: SignalColors
  }
  interface PaletteOptions {
    surfaceContainerLowest?: string
    surfaceContainerLow?: string
    surfaceContainer?: string
    surfaceContainerHigh?: string
    surfaceContainerHighest?: string
    outline?: string
    outlineVariant?: string
    secondaryContainer?: { main: string; contrastText: string }
    primaryContainer?: { main: string; contrastText: string }
    errorContainer?: { main: string; contrastText: string }
    inverse?: { surface: string; onSurface: string; primary: string }
    fileType?: FileTypeColors
    textSubtle?: string
    signal?: SignalColors
  }
  interface Theme {
    sizes: { topbar: number; sidebar: number; rail: number; row: number; rowCompact: number }
  }
  interface ThemeOptions {
    sizes?: { topbar: number; sidebar: number; rail: number; row: number; rowCompact: number }
  }
}

declare module '@mui/material/Fab' {
  interface FabPropsColorOverrides {
    surface: true
  }
}

declare module '@mui/material/Button' {
  interface ButtonPropsColorOverrides {
    surface: true
  }
}
