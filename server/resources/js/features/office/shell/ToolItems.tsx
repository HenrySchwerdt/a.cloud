import { useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import ButtonBase from '@mui/material/ButtonBase'
import IconButton from '@mui/material/IconButton'
import InputBase from '@mui/material/InputBase'
import Tooltip from '@mui/material/Tooltip'
import { Menu, type MenuEntry } from '@/ui/Menu'
import { OfficeIcon } from '../icons/OfficeIcon'
import { ColorMenu } from './ColorMenu'
import { useRovingProps } from './RovingContext'
import type { ToolItem, ToolOption } from './types'

const CONTROL = 32

function entriesOf(options: readonly ToolOption[]): MenuEntry[] {
  return options.map((option) => ({ id: option.id, label: option.label, icon: undefined, checked: option.selected, onSelect: option.onSelect }))
}

function Divider() {
  return <Box role="separator" aria-orientation="vertical" sx={{ width: '1px', height: 20, mx: '8px', bgcolor: 'outlineVariant', flex: 'none' }} />
}

function Press({ item }: { item: Extract<ToolItem, { kind: 'button' }> }) {
  const roving = useRovingProps(item.id)
  return (
    <Tooltip title={item.hint ? `${item.label} (${item.hint})` : item.label}>
      <span>
        <IconButton
          {...roving}
          size="small"
          aria-label={item.label}
          aria-pressed={item.active}
          disabled={item.disabled}
          onClick={item.onPress}
          sx={{ width: CONTROL, height: CONTROL, p: 0, borderRadius: '6px', bgcolor: item.active ? 'secondaryContainer.main' : undefined, color: item.active ? 'secondaryContainer.contrastText' : 'text.primary' }}
        >
          <OfficeIcon name={item.icon} size={20} />
        </IconButton>
      </span>
    </Tooltip>
  )
}

function Dropdown({ item }: { item: Extract<ToolItem, { kind: 'dropdown' }> }) {
  const roving = useRovingProps(item.id)
  return (
    <Menu
      trigger={
        <Tooltip title={item.label}>
          <ButtonBase {...roving} aria-label={item.label} aria-haspopup="menu" disabled={item.disabled} sx={{ height: CONTROL, width: 44, borderRadius: '6px', color: 'text.primary', gap: 0 }}>
            <OfficeIcon name={item.icon} size={20} />
            <OfficeIcon name="arrow_drop_down" size={20} sx={{ ml: -0.25, color: 'text.secondary' }} />
          </ButtonBase>
        </Tooltip>
      }
      entries={entriesOf(item.options)}
    />
  )
}

function Select({ item }: { item: Extract<ToolItem, { kind: 'select' }> }) {
  const roving = useRovingProps(item.id)
  return (
    <Menu
      trigger={
        <Tooltip title={item.label}>
          <ButtonBase
            {...roving}
            aria-label={item.label}
            aria-haspopup="menu"
            disabled={item.disabled}
            sx={{ height: CONTROL, width: item.width, borderRadius: '6px', color: 'text.primary', justifyContent: 'space-between', pl: 1.25, pr: 0.5, fontSize: 14, letterSpacing: 0, minWidth: 0 }}
          >
            <Box component="span" sx={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {item.value}
            </Box>
            <OfficeIcon name="arrow_drop_down" size={20} sx={{ color: 'text.secondary' }} />
          </ButtonBase>
        </Tooltip>
      }
      entries={entriesOf(item.options)}
    />
  )
}

function Stepper({ item }: { item: Extract<ToolItem, { kind: 'stepper' }> }) {
  const roving = useRovingProps(item.id)
  const [draft, setDraft] = useState<string | null>(null)
  const clamp = (value: number) => Math.min(item.max, Math.max(item.min, value))
  const commit = () => {
    const parsed = Number.parseFloat((draft ?? '').replace(',', '.'))
    setDraft(null)
    if (Number.isFinite(parsed)) item.onChange(clamp(parsed))
  }
  return (
    <Box role="group" aria-label={item.label} sx={{ display: 'flex', alignItems: 'center', width: 100, justifyContent: 'center' }}>
      <IconButton size="small" tabIndex={-1} aria-label={`${item.label} −`} onClick={() => item.onChange(clamp(item.value - 1))} sx={{ width: CONTROL, height: CONTROL, p: 0, borderRadius: '6px' }}>
        <OfficeIcon name="remove" size={20} />
      </IconButton>
      <InputBase
        value={draft ?? String(item.value)}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => (event.key === 'Enter' ? commit() : undefined)}
        onFocus={(event) => event.target.select()}
        slotProps={{ input: { inputMode: 'decimal', 'aria-label': item.label, style: { textAlign: 'center' }, ...roving } }}
        sx={{ width: 36, height: 28, border: '1px solid', borderColor: 'outline', borderRadius: '4px', fontSize: 14, bgcolor: 'transparent', '&.Mui-focused': { borderColor: 'primary.main', boxShadow: (theme) => `0 0 0 1px ${theme.palette.primary.main}` } }}
      />
      <IconButton size="small" tabIndex={-1} aria-label={`${item.label} +`} onClick={() => item.onChange(clamp(item.value + 1))} sx={{ width: CONTROL, height: CONTROL, p: 0, borderRadius: '6px' }}>
        <OfficeIcon name="add" size={20} />
      </IconButton>
    </Box>
  )
}

export function ToolItemView({ item }: { item: ToolItem }) {
  switch (item.kind) {
    case 'divider':
      return <Divider />
    case 'button':
      return <Press item={item} />
    case 'dropdown':
      return <Dropdown item={item} />
    case 'select':
      return <Select item={item} />
    case 'stepper':
      return <Stepper item={item} />
    case 'color':
      return <ColorMenu item={item} />
    case 'text':
      return <TextTool item={item} />
  }
}

function TextTool({ item }: { item: Extract<ToolItem, { kind: 'text' }> }) {
  const roving = useRovingProps(item.id)
  return (
    <Button {...roving} size="small" disabled={item.disabled} onClick={item.onPress} sx={{ minHeight: CONTROL, px: 1.5, borderRadius: '6px', color: 'text.primary', fontWeight: 400, fontSize: 14, letterSpacing: 0, flex: 'none' }}>
      {item.label}
    </Button>
  )
}
