import SvgIcon from '@mui/material/SvgIcon'
import type { SxProps, Theme } from '@mui/material/styles'
import { PROJECT_ICONS, PROJECT_ICONS_FILLED } from './icons.generated'

export type ProjectsIconName = keyof typeof PROJECT_ICONS

type Props = { name: ProjectsIconName; size?: number; filled?: boolean; sx?: SxProps<Theme> }

export function ProjectsIcon({ name, size = 20, filled = false, sx }: Props) {
  const filledPaths: Partial<Record<ProjectsIconName, string>> = PROJECT_ICONS_FILLED
  const path = (filled ? filledPaths[name] : undefined) ?? PROJECT_ICONS[name]
  return (
    <SvgIcon viewBox="0 -960 960 960" sx={{ fontSize: size, flex: 'none', ...sx }} aria-hidden="true">
      <path d={path} />
    </SvgIcon>
  )
}
