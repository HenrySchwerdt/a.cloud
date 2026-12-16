import type { ReactNode } from 'react'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'

export type Choice = { id: string; label: ReactNode; ariaLabel?: string; disabled?: boolean }

export function ChoiceGroup({ label, value, options, onChange }: { label: string; value: string; options: readonly Choice[]; onChange: (value: string) => void }) {
  return (
    <ToggleButtonGroup exclusive value={value} aria-label={label} onChange={(_event, next: string | null) => { if (next !== null) onChange(next) }}>
      {options.map((option) => (
        <ToggleButton key={option.id} value={option.id} aria-label={option.ariaLabel} disabled={option.disabled} sx={{ gap: 1, px: 2, textTransform: 'none' }}>
          {option.label}
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
  )
}
