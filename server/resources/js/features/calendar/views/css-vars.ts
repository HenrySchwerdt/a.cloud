import type { CSSProperties } from 'react'

export type CssVars = CSSProperties & { [key: `--${string}`]: string | number }
