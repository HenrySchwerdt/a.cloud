import { useId, type ChangeEventHandler, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from 'react'
import FormControlLabel from '@mui/material/FormControlLabel'
import InputAdornment from '@mui/material/InputAdornment'
import MuiCheckbox from '@mui/material/Checkbox'
import MuiSwitch from '@mui/material/Switch'
import MuiTextField from '@mui/material/TextField'
import NativeSelect from '@mui/material/NativeSelect'

type AnyChange = ChangeEventHandler<HTMLInputElement | HTMLTextAreaElement>

type TextFieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'placeholder' | 'size' | 'color' | 'onChange'> & {
  onChange?: AnyChange
  label: string
  error?: string | null
  helper?: string
  trailing?: ReactNode
}

export function TextField({ label, error, helper, trailing, className, id, type, name, value, defaultValue, onChange, autoComplete, autoFocus, disabled, required, readOnly, ...rest }: TextFieldProps) {
  const generated = useId()
  return (
    <MuiTextField
      id={id ?? generated}
      className={className}
      label={label}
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
      slotProps={{
        htmlInput: { readOnly, required, ...rest },
        formHelperText: { role: error ? 'alert' : undefined },
        inputLabel: type === 'date' ? { shrink: true } : undefined,
        input: trailing ? { endAdornment: <InputAdornment position="end">{trailing}</InputAdornment> } : undefined,
      }}
    />
  )
}

type SelectFieldProps = Omit<SelectHTMLAttributes<HTMLSelectElement>, 'onChange'> & {
  onChange?: AnyChange
  label: string
  children: ReactNode
}

export function SelectField({ label, children, className, id, ...rest }: SelectFieldProps) {
  const generated = useId()
  return (
    <MuiTextField
      id={id ?? generated}
      className={className}
      label={label}
      select
      fullWidth
      value={rest.value}
      defaultValue={rest.defaultValue}
      onChange={rest.onChange}
      name={rest.name}
      disabled={rest.disabled}
      slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
    >
      {children}
    </MuiTextField>
  )
}

type InlineSelectProps = SelectHTMLAttributes<HTMLSelectElement> & { label: string }

export function InlineSelect({ label, children, className, value, defaultValue, onChange, disabled, name }: InlineSelectProps) {
  return (
    <NativeSelect
      className={className}
      value={value}
      defaultValue={defaultValue}
      onChange={onChange}
      disabled={disabled}
      name={name}
      disableUnderline
      inputProps={{ 'aria-label': label }}
      sx={{ fontSize: '0.875rem', minWidth: 112 }}
    >
      {children}
    </NativeSelect>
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
