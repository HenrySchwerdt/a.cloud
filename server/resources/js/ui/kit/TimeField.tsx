import { useReducer } from 'react'
import { Menu } from '../Menu'
import { TextField } from '../Fields'
import { IconButton } from '../Button'
import { formatTimeText, parseTimeText } from './dateText'
import { ClockIcon } from 'lucide-react'

type Props = { compact?: boolean; label: string; value: number | null; onChange: (minutes: number) => void; openLabel: string; step?: number; error?: string | null }

const merge = (state: { text: string | null }, change: { text: string | null }) => ({ ...state, ...change })

export function TimeField({ compact, label, value, onChange, openLabel, step = 30, error }: Props) {
  const [state, patch] = useReducer(merge, { text: null })
  const text = state.text ?? (value === null ? '' : formatTimeText(value))
  const commit = (raw: string) => {
    const parsed = parseTimeText(raw)
    patch({ text: null })
    if (parsed !== null) onChange(parsed)
  }
  const entries = Array.from({ length: Math.floor(1440 / step) }, (_, index) => ({
    id: String(index),
    label: formatTimeText(index * step),
    selected: value === index * step,
    onSelect: () => {
      patch({ text: null })
      onChange(index * step)
    },
  }))
  const field = (
    <TextField
        filled
      label={label}
      value={text}
      error={error}
      onChange={(event) => patch({ text: event.target.value })}
      onBlur={(event) => commit(event.target.value)}
      onKeyDown={(event) => (event.key === 'Enter' ? commit(event.currentTarget.value) : undefined)}
      trailing={compact ? undefined : <Menu restoreFocus={false} trigger={<IconButton small icon={ClockIcon} label={openLabel} />} entries={entries} />}
    />
  )
  if (!compact) return field
  return <Menu restoreFocus={false} trigger={<span>{field}</span>} entries={entries} />
}
