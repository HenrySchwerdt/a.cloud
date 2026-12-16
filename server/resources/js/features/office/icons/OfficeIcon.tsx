import SvgIcon from '@mui/material/SvgIcon'
import type { SxProps, Theme } from '@mui/material/styles'
import { OFFICE_ICONS, OFFICE_ICONS_FILLED } from './officeIcons.generated'

export type OfficeIconName = keyof typeof OFFICE_ICONS

type Props = { name: OfficeIconName; filled?: boolean; size?: number; sx?: SxProps<Theme> }

function filledPath(name: OfficeIconName): string | undefined {
  return Object.entries(OFFICE_ICONS_FILLED).find(([key]) => key === name)?.[1]
}

export function OfficeIcon({ name, filled = false, size = 20, sx }: Props) {
  const path = (filled ? filledPath(name) : undefined) ?? OFFICE_ICONS[name]
  return (
    <SvgIcon viewBox="0 -960 960 960" sx={{ fontSize: size, flex: 'none', ...sx }} aria-hidden="true">
      <path d={path} />
    </SvgIcon>
  )
}
