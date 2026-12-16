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
            px: text || menu ? 1 : 0,
            gap: 0.5,
            borderRadius: `${tokens.radius.control}px`,
            fontSize: 13,
            fontWeight: 500,
            letterSpacing: 0,
            lineHeight: '20px',
            whiteSpace: 'nowrap',
            color: pressed ? 'text.primary' : 'text.secondary',
            bgcolor: pressed ? 'secondaryContainer.main' : 'transparent',
            '&:hover': { bgcolor: pressed ? 'secondaryContainer.main' : 'action.hover' },
            '&:hover, &[aria-expanded="true"]': { color: 'text.primary' },
            '&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: -2 },
            '&.Mui-disabled': { opacity: 0.38 },
          }}
        >
          {glyph(icon, tokens.icon.control)}
          {text ? <span>{text}</span> : null}
          {menu ? <Icon name="keyboard_arrow_down" size={tokens.icon.small} sx={{ color: 'text.secondary', ml: text ? 0.5 : 0 }} /> : null}
        </ButtonBase>
      </span>
    </Tooltip>
  )
})
