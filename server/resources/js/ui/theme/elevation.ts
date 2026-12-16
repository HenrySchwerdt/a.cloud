import type { Shadows } from '@mui/material/styles'

const LEVEL1 = '0 1px 2px 0 rgb(0 0 0 / 0.3), 0 1px 3px 1px rgb(0 0 0 / 0.15)'
const LEVEL2 = '0 1px 2px 0 rgb(0 0 0 / 0.3), 0 2px 6px 2px rgb(0 0 0 / 0.15)'
const LEVEL3 = '0 1px 3px 0 rgb(0 0 0 / 0.3), 0 4px 8px 3px rgb(0 0 0 / 0.15)'
const LEVEL4 = '0 2px 3px 0 rgb(0 0 0 / 0.3), 0 6px 10px 4px rgb(0 0 0 / 0.15)'
const LEVEL5 = '0 4px 4px 0 rgb(0 0 0 / 0.3), 0 8px 12px 6px rgb(0 0 0 / 0.15)'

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
