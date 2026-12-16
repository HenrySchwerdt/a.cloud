import type { ButtonHTMLAttributes, ReactNode } from 'react'
import ButtonBase from '@mui/material/ButtonBase'
import type { SxProps, Theme } from '@mui/material/styles'

type Props = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> & { children?: ReactNode; sx?: SxProps<Theme>; href?: string }

export function Pressable({ children, sx, type = 'button', ...props }: Props) {
  return <ButtonBase type={type} {...props} sx={sx}>{children}</ButtonBase>
}
