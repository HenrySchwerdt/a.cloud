import { forwardRef, type ButtonHTMLAttributes, type ReactElement } from 'react'
import ButtonBase from '@mui/material/ButtonBase'
import { Icon, glyph, type IconName } from '../Icon'
import { tokens } from '../theme/tokens'
import { Tooltip } from './Tooltip'

type Props = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> & {
  icon?: IconName | ReactElement
  label: string
  shortcut?: string
  pressed?: boolean
  menu?: boolean
  text?: string
  width?: number
}

export const ToolbarButton = forwardRef<HTMLButtonElement, Props>(function ToolbarButton({ icon, label, shortcut, pressed, menu, text, width, disabled, ...rest }, ref) {
  return (
    <Tooltip label={label} shortcut={shortcut}>
      <span>
        <ButtonBase
          ref={ref}
          disabled={disabled}
          aria-label={label}
          aria-pressed={pressed}
          aria-haspopup={menu ? 'menu' : undefined}
          {...rest}
          sx={{
            height: tokens.density.control,
            minWidth: width ?? tokens.density.control,
            px: text || menu ? 0.75 : 0,
            gap: 0.25,
            borderRadius: `${tokens.radius.control}px`,
            fontSize: 14,
            fontWeight: 400,
            letterSpacing: '0.1px',
            lineHeight: '20px',
            color: pressed ? 'secondaryContainer.contrastText' : 'text.secondary',
            bgcolor: pressed ? 'secondaryContainer.main' : 'transparent',
            '&:hover': { bgcolor: pressed ? 'secondaryContainer.main' : 'action.hover' },
            '&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: -2 },
            '&.Mui-disabled': { opacity: 0.38 },
          }}
        >
          {glyph(icon)}
          {text ? <span>{text}</span> : null}
          {menu ? <Icon name="arrow_drop_down" size={20} sx={{ color: 'text.secondary', ml: text ? 0.25 : -0.25 }} /> : null}
        </ButtonBase>
      </span>
    </Tooltip>
  )
})
