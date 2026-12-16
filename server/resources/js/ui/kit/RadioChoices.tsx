import FormControlLabel from '@mui/material/FormControlLabel'
import Radio from '@mui/material/Radio'
import RadioGroup from '@mui/material/RadioGroup'
import type { Choice } from './ChoiceGroup'

export function RadioChoices({ label, value, options, onChange }: { label: string; value: string; options: readonly Choice[]; onChange: (value: string) => void }) {
  return (
    <RadioGroup aria-label={label} value={value} onChange={(event) => onChange(event.target.value)} sx={{ mt: 2 }}>
      {options.map((option) => <FormControlLabel key={option.id} value={option.id} disabled={option.disabled} control={<Radio />} label={option.label} />)}
    </RadioGroup>
  )
}
