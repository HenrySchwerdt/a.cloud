import { forwardRef, type ButtonHTMLAttributes } from 'react'
import MuiIconButton from '@mui/material/IconButton'
import Tooltip from '@mui/material/Tooltip'
import { Icon, type IconName } from '../Icon'

type Tone = 'neutral' | 'alert' | 'danger' | 'active'

type Props = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'color'> & {
  icon: IconName
  label: string
  tone?: Tone
  wide?: boolean
  pressed?: boolean
}

const TONES = {
  neutral: { backgroundColor: 'surfaceContainerHigh', color: 'text.primary', hover: 'surfaceContainerHighest' },
  active: { backgroundColor: 'primaryContainer.main', color: 'primaryContainer.contrastText', hover: 'primaryContainer.main' },
  alert: { backgroundColor: 'errorContainer.main', color: 'errorContainer.contrastText', hover: 'errorContainer.main' },
  danger: { backgroundColor: 'error.main', color: 'error.contrastText', hover: 'error.dark' },
} as const

export const RoundButton = forwardRef<HTMLButtonElement, Props>(function RoundButton({ icon, label, tone = 'neutral', wide, pressed, type = 'button', ...rest }, ref) {
  const { backgroundColor, color, hover } = TONES[tone]
  return (
    <Tooltip title={label} placement="top">
      <MuiIconButton
        ref={ref}
        type={type}
        aria-label={label}
        aria-pressed={pressed}
        sx={{ backgroundColor, color, width: wide ? 72 : 48, height: 48, borderRadius: wide ? 24 : '50%', '&:hover': { backgroundColor: hover, filter: 'brightness(1.08)' } }}
        {...rest}
      >
        <Icon name={icon} filled size={24} />
      </MuiIconButton>
    </Tooltip>
  )
})
