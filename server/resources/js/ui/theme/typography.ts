import type { TypographyVariantsOptions } from '@mui/material/styles'

export const FONT = "'Roboto Variable', Roboto, system-ui, -apple-system, 'Segoe UI', sans-serif"

function scale(size: number, line: number, weight: 400 | 500, tracking: number) {
  return { fontSize: `${size / 16}rem`, lineHeight: `${line / 16}rem`, fontWeight: weight, letterSpacing: `${tracking}px` }
}

export const typography: TypographyVariantsOptions = {
  fontFamily: FONT,
  fontWeightLight: 400,
  fontWeightRegular: 400,
  fontWeightMedium: 500,
  fontWeightBold: 500,
  h1: scale(57, 64, 400, -0.25),
  h2: scale(45, 52, 400, 0),
  h3: scale(36, 44, 400, 0),
  h4: scale(28, 36, 400, 0),
  h5: scale(24, 32, 400, 0),
  h6: scale(22, 28, 400, 0),
  subtitle1: scale(16, 24, 500, 0.15),
  subtitle2: scale(14, 20, 500, 0.1),
  body1: scale(14, 20, 400, 0.2),
  body2: scale(12, 16, 400, 0.3),
  button: { ...scale(14, 20, 500, 0.1), textTransform: 'none' },
  caption: scale(12, 16, 400, 0.4),
  overline: { ...scale(11, 16, 500, 0.5), textTransform: 'none' },
}
