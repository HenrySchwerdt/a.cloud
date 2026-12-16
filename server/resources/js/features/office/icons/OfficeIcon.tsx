import SvgIcon from '@mui/material/SvgIcon'
import type { SxProps, Theme } from '@mui/material/styles'
import { CUSTOM_ICONS, CUSTOM_LAYERS } from './customIcons'
import { OFFICE_ICONS, OFFICE_ICONS_FILLED } from './officeIcons.generated'

export type OfficeIconName = keyof typeof OFFICE_ICONS | keyof typeof CUSTOM_ICONS

const paths = { ...OFFICE_ICONS, ...CUSTOM_ICONS }
const filledPaths: Partial<Record<OfficeIconName, string>> = OFFICE_ICONS_FILLED

type Props = { name: OfficeIconName; filled?: boolean; size?: number; sx?: SxProps<Theme> }

export function OfficeIcon({ name, filled = false, size = 20, sx }: Props) {
  const path = (filled ? filledPaths[name] : undefined) ?? paths[name]
  return (
    <SvgIcon viewBox="0 -960 960 960" sx={{ fontSize: size, flex: 'none', ...sx }} aria-hidden="true">
      <path d={path} />
      {(CUSTOM_LAYERS[name] ?? []).map((layer) => (
        <path key={layer.d} d={layer.d} opacity={layer.opacity} />
      ))}
    </SvgIcon>
  )
}
