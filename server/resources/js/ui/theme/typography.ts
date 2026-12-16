import type { TypographyVariantsOptions } from '@mui/material/styles'

export const FONT = "'Inter Variable', Inter, system-ui, -apple-system, 'Segoe UI', sans-serif"

function scale(size: number, line: number, weight: 400 | 500 | 600, tracking: number) {
  return { fontSize: `${size / 16}rem`, lineHeight: `${line / 16}rem`, fontWeight: weight, letterSpacing: `${tracking}px` }
}

export const typography: TypographyVariantsOptions = {
  fontFamily: FONT,
  fontSize: 14,
  fontWeightLight: 400,
  fontWeightRegular: 400,
  fontWeightMedium: 500,
  fontWeightBold: 600,
  h1: scale(20, 28, 600, -0.2),
  h2: scale(18, 24, 600, -0.2),
  h3: scale(16, 24, 600, -0.1),
  h4: scale(20, 28, 600, -0.2),
  h5: scale(16, 24, 600, -0.1),
  h6: scale(14, 20, 600, 0),
  subtitle1: scale(14, 20, 500, 0),
  subtitle2: scale(13, 20, 500, 0),
  body1: scale(14, 20, 400, 0),
  body2: scale(13, 18, 400, 0),
  button: { ...scale(13, 20, 500, 0), textTransform: 'none' },
  caption: scale(12, 16, 400, 0),
  overline: { ...scale(12, 16, 500, 0), textTransform: 'none' },
}
