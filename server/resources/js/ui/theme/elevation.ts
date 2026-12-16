import type { Shadows } from '@mui/material/styles'

const LEVEL1 = '0 1px 2px 0 rgb(0 0 0 / 0.12)'
const LEVEL2 = '0 2px 6px 0 rgb(0 0 0 / 0.14)'
const LEVEL3 = '0 4px 12px 0 rgb(0 0 0 / 0.16)'
const LEVEL4 = '0 6px 18px 0 rgb(0 0 0 / 0.18)'
const LEVEL5 = '0 8px 24px 0 rgb(0 0 0 / 0.2)'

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
    shorter: 150,
    short: 200,
    standard: 250,
    complex: 300,
    enteringScreen: 225,
    leavingScreen: 195,
  },
}
