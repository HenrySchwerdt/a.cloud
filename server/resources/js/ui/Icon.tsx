import SvgIcon from '@mui/material/SvgIcon'
import type { SxProps, Theme } from '@mui/material/styles'
import { ICONS, ICONS_FILLED } from './icons.generated'

export type IconName = keyof typeof ICONS

function filledPath(name: IconName): string | null {
  return name in ICONS_FILLED ? (Object.entries(ICONS_FILLED).find(([key]) => key === name)?.[1] ?? null) : null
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
