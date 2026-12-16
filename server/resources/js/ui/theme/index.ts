import { createTheme } from '@mui/material/styles'
import { buttons } from './buttons'
import { shadows, motion } from './elevation'
import { inputs } from './inputs'
import { darkPalette, lightPalette } from './palette'
import { surfaces } from './surfaces'
import { tables } from './tables'
import { tokens } from './tokens'
import { typography } from './typography'

export const theme = createTheme({
  cssVariables: { colorSchemeSelector: '[data-theme="%s"]', cssVarPrefix: 'mui' },
  colorSchemes: { light: { palette: lightPalette }, dark: { palette: darkPalette } },
  shape: { borderRadius: 3 },
  typography,
  shadows,
  transitions: motion,
  sizes: { topbar: tokens.layout.topbar, sidebar: tokens.layout.sidebar, rail: 72, row: tokens.density.row, rowCompact: tokens.density.control },
  spacing: 8,
  breakpoints: { values: { xs: 0, sm: 600, md: 840, lg: 1240, xl: 1440 } },
  components: { ...surfaces, ...buttons, ...inputs, ...tables },
})
