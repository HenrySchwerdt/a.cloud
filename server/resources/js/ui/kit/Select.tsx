import Box from '@mui/material/Box'
import { useState, type ReactNode } from 'react'
import { Menu, type MenuEntry } from '../Menu'
import { tokens } from '../theme/tokens'
import { ToolbarButton } from './ToolbarButton'

export type SelectOption<T extends string> = { value: T; label: ReactNode; text?: string; description?: string }

type Props<T extends string> = {
  label: string
  value: T
  options: readonly SelectOption<T>[]
  onChange: (value: T) => void
  onHighlight?: (value: T | null) => void
  width?: number
  field?: boolean
  pill?: boolean
}

export function Select<T extends string>({ label, value, options, onChange, onHighlight, width, field, pill }: Props<T>) {
  const [open, setOpen] = useState(false)
  const current = options.find((option) => option.value === value)
  const entries: MenuEntry[] = options.map((option) => ({
    id: option.value,
    label: option.label,
    description: option.description,
    selected: option.value === value,
    onHighlight: (on) => onHighlight?.(on ? option.value : null),
    onSelect: () => onChange(option.value),
  }))
  const menu = (
    <Menu
      open={open}
      onOpenChange={setOpen}
      restoreFocus={false}
      trigger={<ToolbarButton label={label} text={current?.text ?? (typeof current?.label === 'string' ? current.label : '')} menu width={width} />}
      entries={entries}
    />
  )
  if (pill) {
    return (
      <Box sx={{ display: 'inline-flex', '& .MuiButtonBase-root': { height: tokens.density.control, borderRadius: 2, border: '1px solid', borderColor: 'outline', px: 1.5, minWidth: width ?? 96, justifyContent: 'space-between', gap: 1, fontSize: 14 } }}>{menu}</Box>
    )
  }
  if (!field) return menu
  return (
    <Box sx={{ display: 'inline-flex', '& .MuiButtonBase-root': { height: tokens.density.field, borderRadius: 2, bgcolor: 'background.paper', border: '1px solid', borderColor: 'outline', px: 1.5, minWidth: width ?? 120, justifyContent: 'space-between', gap: 1 } }}>{menu}</Box>
  )
}
