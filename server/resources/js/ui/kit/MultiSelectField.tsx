import Autocomplete from '@mui/material/Autocomplete'
import TextField from '@mui/material/TextField'

export type MultiOption = { id: string; label: string }

export function MultiSelectField({ label, options, value, onChange, name, disabled }: {
  label: string
  options: readonly MultiOption[]
  value: readonly string[]
  onChange: (value: string[]) => void
  name?: string
  disabled?: boolean
}) {
  return (
    <>
    {name ? <input type="hidden" name={name} value={value.join(',')} /> : null}
    <Autocomplete
      multiple
      disabled={disabled}
      options={options}
      value={options.filter((option) => value.includes(option.id))}
      getOptionLabel={(option) => option.label}
      isOptionEqualToValue={(a, b) => a.id === b.id}
      onChange={(_event, next) => onChange(next.map((option) => option.id))}
      renderInput={(params) => <TextField {...params} label={label} />}
    />
    </>
  )
}
