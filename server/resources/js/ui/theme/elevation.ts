import type { Shadows } from '@mui/material/styles'

const LEVEL1 = '0 1px 2px 0 rgb(0 0 0 / 0.05)'
const LEVEL2 = '0 2px 8px -2px rgb(0 0 0 / 0.08), 0 1px 2px 0 rgb(0 0 0 / 0.04)'
const LEVEL3 = '0 8px 24px -4px rgb(0 0 0 / 0.10), 0 2px 6px -2px rgb(0 0 0 / 0.05), 0 0 0 1px rgb(0 0 0 / 0.04)'
const LEVEL4 = '0 12px 32px -6px rgb(0 0 0 / 0.12), 0 2px 8px -2px rgb(0 0 0 / 0.06), 0 0 0 1px rgb(0 0 0 / 0.04)'
const LEVEL5 = '0 16px 48px -8px rgb(0 0 0 / 0.16), 0 4px 12px -4px rgb(0 0 0 / 0.06), 0 0 0 1px rgb(0 0 0 / 0.04)'

export const SHADOW = { card: LEVEL1, menu: LEVEL3, dialog: LEVEL4 }

export const shadows: Shadows = [
  'none',
  LEVEL1,
  LEVEL1,
  LEVEL2,
  LEVEL2,
  LEVEL3,
  LEVEL3,
  LEVEL3,
  LEVEL3,
  LEVEL4,
  LEVEL4,
  LEVEL4,
  LEVEL4,
  LEVEL4,
  LEVEL4,
  LEVEL5,
  LEVEL5,
  LEVEL5,
  LEVEL5,
  LEVEL5,
  LEVEL5,
  LEVEL5,
  LEVEL5,
  LEVEL5,
  LEVEL5,
]

export const motion = {
  easing: {
    easeInOut: 'cubic-bezier(0.2, 0, 0, 1)',
    easeOut: 'cubic-bezier(0.05, 0.7, 0.1, 1)',
    easeIn: 'cubic-bezier(0.3, 0, 0.8, 0.15)',
    sharp: 'cubic-bezier(0.3, 0, 1, 1)',
  },
  duration: {
    shortest: 100,
    shorter: 120,
    short: 150,
    standard: 200,
    complex: 250,
    enteringScreen: 180,
    leavingScreen: 150,
  },
}
