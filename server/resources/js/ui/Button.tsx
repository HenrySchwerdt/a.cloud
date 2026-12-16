import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import MuiButton from '@mui/material/Button'
import Fab from '@mui/material/Fab'
import MuiIconButton from '@mui/material/IconButton'
import Tooltip from '@mui/material/Tooltip'
import { Icon, type IconName } from './Icon'

type Variant = 'filled' | 'tonal' | 'outlined' | 'text' | 'danger' | 'raised' | 'fab'

type ButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'color'> & {
  variant?: Variant
  icon?: IconName
  compact?: boolean
  block?: boolean
  href?: string
  download?: boolean
  children?: ReactNode
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'text', icon, compact, block, href, download, children, type = 'button', ...rest },
  ref,
) {
  if (variant === 'raised' || variant === 'fab') {
    return (
      <Fab ref={ref} variant="extended" color="primary" type={type} sx={{ '& .MuiSvgIcon-root': { color: 'primary.main' } }} {...rest}>
        {icon ? <Icon name={icon} size={24} /> : null}
        {children}
      </Fab>
    )
  }
  const tonal = {
    backgroundColor: 'secondaryContainer.main',
    color: 'secondaryContainer.contrastText',
    '&:hover': { backgroundColor: 'secondaryContainer.main', filter: 'brightness(0.96)' },
  }
  const sx = variant === 'tonal' ? tonal : undefined
  const mui = variant === 'filled' || variant === 'danger' ? 'contained' : variant === 'tonal' ? 'contained' : variant
  if (href) {
    return (
      <MuiButton component="a" href={href} download={download} variant={mui} color={variant === 'danger' ? 'error' : 'primary'} size={compact ? 'small' : 'medium'} fullWidth={block} startIcon={icon ? <Icon name={icon} size={18} /> : undefined} sx={sx}>
        {children}
      </MuiButton>
    )
  }
  return (
    <MuiButton
      ref={ref}
      type={type}
      variant={mui}
      color={variant === 'danger' ? 'error' : 'primary'}
      size={compact ? 'small' : 'medium'}
      fullWidth={block}
      startIcon={icon ? <Icon name={icon} size={18} /> : undefined}
      sx={sx}
      {...rest}
    >
      {children}
    </MuiButton>
  )
})

type IconButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'color'> & {
  icon: IconName
  label: string
  filled?: boolean
  small?: boolean
  tipAlign?: 'start' | 'center' | 'end'
  tip?: boolean
}

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { icon, label, filled, small, tipAlign = 'center', tip = true, type = 'button', ...rest },
  ref,
) {
  const placement = tipAlign === 'start' ? 'bottom-start' : tipAlign === 'end' ? 'bottom-end' : 'bottom'
  const button = (
    <MuiIconButton ref={ref} type={type} size={small ? 'small' : 'medium'} aria-label={label} {...rest}>
      <Icon name={icon} filled={filled} size={small ? 20 : 24} />
    </MuiIconButton>
  )
  return tip ? (
    <Tooltip title={label} placement={placement}>
      {button}
    </Tooltip>
  ) : (
    button
  )
})
