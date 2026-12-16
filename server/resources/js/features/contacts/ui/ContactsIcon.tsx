import SvgIcon from '@mui/material/SvgIcon'
import type { SxProps, Theme } from '@mui/material/styles'
import { CONTACTS_ICONS } from './icons.generated'

export type ContactsIconName = keyof typeof CONTACTS_ICONS

type Props = { name: ContactsIconName; size?: number; sx?: SxProps<Theme> }

export function ContactsIcon({ name, size = 24, sx }: Props) {
  return (
    <SvgIcon viewBox="0 -960 960 960" sx={{ fontSize: size, flex: 'none', ...sx }} aria-hidden="true">
      <path d={CONTACTS_ICONS[name]} />
    </SvgIcon>
  )
}
