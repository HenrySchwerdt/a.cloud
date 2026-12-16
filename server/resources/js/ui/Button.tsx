import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import MuiButton from '@mui/material/Button'
import Fab from '@mui/material/Fab'
import MuiIconButton from '@mui/material/IconButton'
import Tooltip from '@mui/material/Tooltip'
import { Icon, type LucideIcon } from './Icon'
import { isRouterHref } from './linkTarget'

type Variant = 'filled' | 'tonal' | 'outlined' | 'text' | 'danger' | 'raised' | 'fab' | 'neutral' | 'quiet'

type ButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'color'> & {
  variant?: Variant
  icon?: LucideIcon
  endIcon?: LucideIcon
  align?: 'start' | 'center'
  compact?: boolean
  block?: boolean
  href?: string
  download?: boolean
  target?: string
  children?: ReactNode
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'text', icon, endIcon, align = 'center', compact, block, href, download, target, children, type = 'button', ...rest },
  ref,
) {
  if (variant === 'raised' || variant === 'fab') {
    return (
      <Fab ref={ref} variant="extended" color="primary" type={type} sx={{ '& .lucide': { color: 'primary.main' } }} {...rest}>
        {icon ? <Icon icon={icon} size={24} /> : null}
        {children}
      </Fab>
    )
  }
  const tonal = {
    backgroundColor: 'secondaryContainer.main',
    color: 'secondaryContainer.contrastText',
    '&:hover': { backgroundColor: 'secondaryContainer.main', filter: 'brightness(0.96)' },
  }
  const neutral = { color: 'text.primary', borderColor: 'outline', '&:hover': { borderColor: 'outline', backgroundColor: 'action.hover' } }
  const quiet = { color: 'text.primary', '&:hover': { backgroundColor: 'action.hover' } }
  const sx = { ...(variant === 'tonal' ? tonal : {}), ...(variant === 'quiet' ? quiet : {}), ...(variant === 'neutral' ? neutral : {}), ...(align === 'start' && { justifyContent: 'flex-start' }) }
  const mui = variant === 'filled' || variant === 'danger' ? 'contained' : variant === 'tonal' ? 'contained' : variant === 'neutral' ? 'outlined' : variant === 'quiet' ? 'text' : variant
  if (href) {
    const common = { variant: mui, color: variant === 'danger' ? 'error' : 'primary', size: compact ? 'small' : 'medium', fullWidth: block, startIcon: icon ? <Icon icon={icon} size={18} /> : undefined, endIcon: endIcon ? <Icon icon={endIcon} size={18} /> : undefined, sx } as const
    return isRouterHref(href, { download, target }) ? (
      <MuiButton href={href} {...common}>
        {children}
      </MuiButton>
    ) : (
      <MuiButton component="a" href={href} download={download} target={target} rel={target === '_blank' ? 'noopener noreferrer' : undefined} {...common}>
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
      startIcon={icon ? <Icon icon={icon} size={18} /> : undefined}
      endIcon={endIcon ? <Icon icon={endIcon} size={18} /> : undefined}
      sx={sx}
      {...rest}
    >
      {children}
    </MuiButton>
  )
})

type IconButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'color'> & {
  icon: LucideIcon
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
      <Icon icon={icon} filled={filled} size={small ? 20 : 24} />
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

type IconLinkProps = { href: string; icon: LucideIcon; label: string; download?: boolean; target?: string }

export function IconLink({ href, icon, label, download, target }: IconLinkProps) {
  const glyph = <Icon icon={icon} />
  return (
    <Tooltip title={label}>
      {isRouterHref(href, { download, target }) ? (
        <MuiIconButton href={href} aria-label={label}>
          {glyph}
        </MuiIconButton>
      ) : (
        <MuiIconButton component="a" href={href} download={download} target={target} rel={target === '_blank' ? 'noopener noreferrer' : undefined} aria-label={label}>
          {glyph}
        </MuiIconButton>
      )}
    </Tooltip>
  )
}
