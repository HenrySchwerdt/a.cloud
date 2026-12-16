import Box from '@mui/material/Box'
import { useState, type ReactElement, type ReactNode } from 'react'
import { Menu, type MenuEntry } from '../Menu'
import { tokens } from '../theme/tokens'
import { ToolbarButton } from './ToolbarButton'

export type SelectOption<T extends string> = { value: T; label: ReactNode; text?: string; description?: string; icon?: ReactElement }

type Props<T extends string> = {
  label: string
  value: T
  options: readonly SelectOption<T>[]
  onChange: (value: T) => void
  onHighlight?: (value: T | null) => void
  width?: number
  field?: boolean
  pill?: boolean
  property?: boolean
}

const bordered = { height: tokens.density.control, borderRadius: `${tokens.radius.control}px`, bgcolor: 'background.paper', border: '1px solid', borderColor: 'outline', px: 1.5, justifyContent: 'space-between', gap: 1, fontSize: 13, color: 'text.primary', '&:hover': { bgcolor: 'surfaceContainerLow' } }

export function Select<T extends string>({ label, value, options, onChange, onHighlight, width, field, pill, property }: Props<T>) {
  const [open, setOpen] = useState(false)
  const current = options.find((option) => option.value === value)
  const entries: MenuEntry[] = options.map((option) => ({
    id: option.value,
    label: option.label,
    icon: option.icon,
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
      trigger={<ToolbarButton label={label} icon={property ? current?.icon : undefined} text={current?.text ?? (typeof current?.label === 'string' ? current.label : '')} menu width={width} />}
      entries={entries}
    />
  )
  if (property) {
    return (
      <Box sx={{ display: 'flex', width: '100%', '& > span, & .MuiButtonBase-root': { width: '100%' }, '& .MuiButtonBase-root': { height: tokens.density.control, px: 1, justifyContent: 'flex-start', gap: 1, color: 'text.primary', fontWeight: 400, '& > svg:last-of-type': { ml: 'auto', opacity: 0 }, '&:hover > svg:last-of-type, &.Mui-focusVisible > svg:last-of-type': { opacity: 1 } } }}>{menu}</Box>
    )
  }
  if (pill) {
    return <Box sx={{ display: 'inline-flex', flex: 'none', '& .MuiButtonBase-root': { ...bordered, minWidth: width ?? 96 } }}>{menu}</Box>
  }
  if (!field) return menu
  return <Box sx={{ display: 'inline-flex', '& .MuiButtonBase-root': { ...bordered, minWidth: width ?? 120 } }}>{menu}</Box>
}
