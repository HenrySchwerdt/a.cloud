import { Children, createContext, isValidElement, use, useId, useState, type ChangeEventHandler, type InputHTMLAttributes, type ReactNode } from 'react'
import Box from '@mui/material/Box'
import ButtonBase from '@mui/material/ButtonBase'
import Typography from '@mui/material/Typography'
import { IconButton } from './Button'
import { Icon } from './Icon'
import { Menu } from './Menu'
import { tokens } from './theme/tokens'
import FormControlLabel from '@mui/material/FormControlLabel'
import InputAdornment from '@mui/material/InputAdornment'
import MuiCheckbox from '@mui/material/Checkbox'
import MuiSwitch from '@mui/material/Switch'
import MuiTextField from '@mui/material/TextField'
import { ChevronDownIcon, EyeIcon, EyeOffIcon } from 'lucide-react'

type AnyChange = ChangeEventHandler<HTMLInputElement | HTMLTextAreaElement>

type TextFieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'placeholder' | 'size' | 'color' | 'onChange'> & {
  onChange?: AnyChange
  label: string
  error?: string | null
  helper?: string
  trailing?: ReactNode
  filled?: boolean
}

export const FieldLabels = createContext({ show: 'Show password', hide: 'Hide password' })

export function TextField({ label, error, helper, trailing, filled, className, id, type: wanted, name, value, defaultValue, onChange, autoComplete, autoFocus, disabled, required, readOnly, ...rest }: TextFieldProps) {
  const generated = useId()
  const [shown, setShown] = useState(false)
  const reveal = use(FieldLabels)
  const type = wanted === 'password' && shown ? 'text' : wanted
  const eye = wanted === 'password' ? <IconButton small icon={shown ? EyeOffIcon : EyeIcon} label={shown ? reveal.hide : reveal.show} onClick={() => setShown(!shown)} /> : null
  return (
    <MuiTextField
      id={id ?? generated}
      className={className}
      label={filled ? undefined : label}
      hiddenLabel={filled}
      type={type}
      name={name}
      value={value}
      defaultValue={defaultValue}
      onChange={onChange}
      autoComplete={autoComplete}
      autoFocus={autoFocus}
      disabled={disabled}
      error={Boolean(error)}
      helperText={error ?? helper}
      fullWidth
      variant={filled ? 'filled' : 'outlined'}
      sx={filled ? { '& .MuiFilledInput-root': { borderRadius: 2, bgcolor: 'surfaceContainer', '&:hover, &.Mui-focused': { bgcolor: 'surfaceContainer' }, '&:before, &:after': { display: 'none' } }, '& .MuiFilledInput-input': { py: '9px', px: 1.5 } } : undefined}
      slotProps={{
        htmlInput: { readOnly, required, ...(filled ? { 'aria-label': label } : {}), ...rest },
        formHelperText: { role: error ? 'alert' : undefined },
        inputLabel: type === 'date' ? { shrink: true } : undefined,
        input: trailing || eye ? { endAdornment: <InputAdornment position="end">{trailing}{eye}</InputAdornment> } : undefined,
      }}
    />
  )
}

type SelectChange = (event: { target: { value: string } }) => void

type SelectFieldProps = {
  label: string
  children: ReactNode
  value?: string | number
  defaultValue?: string | number
  name?: string
  disabled?: boolean
  onChange?: SelectChange
}

type Choice = { value: string; label: ReactNode; disabled: boolean }

function choicesOf(children: ReactNode): Choice[] {
  return Children.toArray(children).flatMap((child) => {
    if (!isValidElement<{ value?: string | number; disabled?: boolean; children?: ReactNode }>(child)) return []
    const value = child.props.value === undefined ? '' : String(child.props.value)
    return [{ value, label: child.props.children, disabled: child.props.disabled === true }]
  })
}

export function SelectField({ label, children, value, defaultValue, name, disabled, onChange }: SelectFieldProps) {
  const choices = choicesOf(children)
  const [picked, setOwn] = useState<string | null>(null)
  const own = picked ?? (defaultValue === undefined ? (choices[0]?.value ?? '') : String(defaultValue))
  const current = value === undefined ? own : String(value)
  const shown = choices.find((choice) => choice.value === current)
  return (
    <Box sx={{ position: 'relative' }}>
      {name ? <input type="hidden" name={name} value={current} /> : null}
      <Menu
        restoreFocus={false}
        trigger={
          <ButtonBase
            disabled={disabled}
            aria-label={label}
            aria-haspopup="listbox"
            sx={{ position: 'relative', width: '100%', height: tokens.density.field, px: 1.5, borderRadius: 2, bgcolor: 'background.paper', border: '1px solid', borderColor: 'outline', justifyContent: 'space-between', textAlign: 'left', gap: 1, fontSize: 14, color: 'text.primary', '&:hover': { borderColor: 'text.primary' }, '&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: -1 } }}
          >
            <Typography component="span" variant="caption" color="text.secondary" sx={{ position: 'absolute', top: -8, left: 8, px: 0.5, bgcolor: 'background.paper', lineHeight: '16px' }}>{label}</Typography>
            <Typography component="span" variant="body1" noWrap sx={{ minWidth: 0 }}>{shown?.label ?? '\u00a0'}</Typography>
            <Box component="span" sx={{ display: 'inline-flex', flex: 'none', color: 'text.secondary' }}><Icon icon={ChevronDownIcon} size={20} /></Box>
          </ButtonBase>
        }
        entries={choices.map((choice) => ({
          id: choice.value,
          label: choice.label,
          disabled: choice.disabled,
          selected: choice.value === current,
          onSelect: () => {
            setOwn(choice.value)
            onChange?.({ target: { value: choice.value } })
          },
        }))}
      />
    </Box>
  )
}

type SwitchProps = {
  checked: boolean
  onChange: (checked: boolean) => void
  label: string
  disabled?: boolean
}

export function Switch({ checked, onChange, label, disabled }: SwitchProps) {
  return <MuiSwitch checked={checked} disabled={disabled} onChange={(event) => onChange(event.target.checked)} slotProps={{ input: { 'aria-label': label } }} />
}

type CheckboxProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & { label: string }

export function Checkbox({ label, className, checked, defaultChecked, onChange, disabled, name }: CheckboxProps) {
  return (
    <FormControlLabel
      className={className}
      label={label}
      control={<MuiCheckbox checked={checked} defaultChecked={defaultChecked} onChange={onChange} disabled={disabled} name={name} />}
    />
  )
}
