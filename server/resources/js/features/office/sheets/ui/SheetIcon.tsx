import SvgIcon from '@mui/material/SvgIcon'
import type { SxProps, Theme } from '@mui/material/styles'
import { SHEET_ICONS } from './sheetIcons.generated'

export type SheetIconName = keyof typeof SHEET_ICONS

export function SheetIcon({ name, size = 20, sx }: { name: SheetIconName; size?: number; sx?: SxProps<Theme> }) {
  return (
    <SvgIcon viewBox="0 -960 960 960" sx={{ fontSize: size, flex: 'none', ...sx }} aria-hidden="true">
      <path d={SHEET_ICONS[name]} />
    </SvgIcon>
  )
}
