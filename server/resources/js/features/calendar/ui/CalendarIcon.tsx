import SvgIcon from '@mui/material/SvgIcon'
import type { SxProps, Theme } from '@mui/material/styles'
import { CALENDAR_ICONS } from './icons.generated'

export type CalendarIconName = keyof typeof CALENDAR_ICONS

type Props = { name: CalendarIconName; size?: number; sx?: SxProps<Theme> }

export function CalendarIcon({ name, size = 24, sx }: Props) {
  return (
    <SvgIcon viewBox="0 -960 960 960" sx={{ fontSize: size, flex: 'none', ...sx }} aria-hidden="true">
      <path d={CALENDAR_ICONS[name]} />
    </SvgIcon>
  )
}
