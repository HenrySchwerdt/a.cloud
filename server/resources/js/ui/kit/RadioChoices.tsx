import { useId } from 'react'
import { RadioGroup, RadioGroupItem } from '../shadcn/radio-group'
import type { Choice } from './ChoiceGroup'

export function RadioChoices({ label, value, options, onChange }: { label: string; value: string; options: readonly Choice[]; onChange: (value: string) => void }) {
  const prefix = useId()
  return (
    <RadioGroup aria-label={label} value={value} onValueChange={onChange}>
      {options.map((option) => (
        <label key={option.id} htmlFor={`${prefix}-${option.id}`} className="flex min-h-control items-center gap-2 text-sm has-disabled:opacity-50">
          <RadioGroupItem id={`${prefix}-${option.id}`} value={option.id} disabled={option.disabled} />
          {option.label}
        </label>
      ))}
    </RadioGroup>
  )
}
