const palette = (path: string): string => `var(--mui-palette-${path})`

export const v = {
  primary: palette('primary-main'),
  onPrimary: palette('primary-contrastText'),
  background: palette('background-default'),
  surface: palette('background-paper'),
  text: palette('text-primary'),
  textVariant: palette('text-secondary'),
  divider: palette('divider'),
  outline: palette('outline'),
  outlineVariant: palette('outlineVariant'),
  hover: palette('action-hover'),
  secondaryContainer: palette('secondaryContainer-main'),
  onSecondaryContainer: palette('secondaryContainer-contrastText'),
  surfaceLow: palette('surfaceContainerLow'),
  surfaceContainer: palette('surfaceContainer'),
  surfaceHigh: palette('surfaceContainerHigh'),
  surfaceHighest: palette('surfaceContainerHighest'),
  inverseSurface: palette('inverse-surface'),
  inverseOnSurface: palette('inverse-onSurface'),
  inversePrimary: palette('inverse-primary'),
}
