import { createTheme } from '@mui/material/styles'
import { buttons } from './buttons'
import { shadows, motion } from './elevation'
import { inputs } from './inputs'
import { darkPalette, lightPalette } from './palette'
import { surfaces } from './surfaces'
import { tables } from './tables'
import { typography } from './typography'

export const theme = createTheme({
  cssVariables: { colorSchemeSelector: '[data-theme="%s"]', cssVarPrefix: 'mui' },
  colorSchemes: { light: { palette: lightPalette }, dark: { palette: darkPalette } },
  shape: { borderRadius: 8 },
  typography,
  shadows,
  transitions: motion,
  sizes: { topbar: 64, sidebar: 256, rail: 72, row: 48, rowCompact: 40 },
  breakpoints: { values: { xs: 0, sm: 600, md: 840, lg: 1240, xl: 1440 } },
  components: { ...surfaces, ...buttons, ...inputs, ...tables },
})
