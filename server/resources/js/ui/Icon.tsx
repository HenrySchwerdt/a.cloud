import type { ReactElement, ReactNode } from 'react'
import SvgIcon from '@mui/material/SvgIcon'
import type { SxProps, Theme } from '@mui/material/styles'
import { ICONS, ICONS_FILLED } from './icons.generated'

export type IconName = keyof typeof ICONS

function filledPath(name: IconName): string | null {
  const paths: Partial<Record<IconName, string>> = ICONS_FILLED
  return paths[name] ?? null
}

type Props = {
  name: IconName
  filled?: boolean
  size?: number
  className?: string
  sx?: SxProps<Theme>
}

export function Icon({ name, filled = false, size = 24, className, sx }: Props) {
  const path = (filled ? filledPath(name) : null) ?? ICONS[name]
  return (
    <SvgIcon className={className} viewBox="0 -960 960 960" sx={{ fontSize: size, flex: 'none', ...sx }} aria-hidden="true">
      <path d={path} />
    </SvgIcon>
  )
}

export function isIconName(value: unknown): value is IconName {
  return typeof value === 'string' && Object.hasOwn(ICONS, value)
}

export function glyph(icon: IconName | ReactElement | undefined, size = 20): ReactNode {
  return isIconName(icon) ? <Icon name={icon} size={size} /> : (icon ?? null)
}
