import type { ReactNode } from 'react'
import { ToggleGroup, ToggleGroupItem } from '../shadcn/toggle-group'

export type Choice = { id: string; label: ReactNode; ariaLabel?: string; disabled?: boolean }

export function ChoiceGroup({ label, value, options, onChange }: { label: string; value: string; options: readonly Choice[]; onChange: (value: string) => void }) {
  return (
    <ToggleGroup type="single" aria-label={label} value={value} onValueChange={(next) => { if (next) onChange(next) }}>
      {options.map((option) => (
        <ToggleGroupItem key={option.id} value={option.id} aria-label={option.ariaLabel} disabled={option.disabled}>
          {option.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}
