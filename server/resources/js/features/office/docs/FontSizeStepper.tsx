import { useState } from 'react'
import { useT } from '@/i18n'
import { InlineInput, ToolbarButton } from '@/ui/kit'
import { OfficeIcon, useRovingProps } from './sharedShell'

type Props = { value: number; min: number; max: number; onChange: (size: number) => void }

export function FontSizeStepper({ value, min, max, onChange }: Props) {
  const t = useT()
  const roving = useRovingProps('size')
  const [draft, setDraft] = useState<string | null>(null)
  const label = t('office.cmd.fontSize')
  const clamp = (size: number) => Math.min(max, Math.max(min, size))
  const commit = () => {
    const parsed = Number.parseFloat((draft ?? '').replace(',', '.'))
    setDraft(null)
    if (Number.isFinite(parsed)) onChange(clamp(parsed))
  }
  return (
    <div role="group" aria-label={label} className="flex items-center gap-0.5">
      <ToolbarButton tabIndex={-1} icon={<OfficeIcon name="remove" size={16} />} label={`${label} −`} className="size-7 min-w-7" onClick={() => onChange(clamp(value - 1))} />
      <InlineInput
        value={draft ?? String(value)}
        label={label}
        width={52}
        height={28}
        align="center"
        selectOnFocus
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => (event.key === 'Enter' ? commit() : undefined)}
        inputProps={{ inputMode: 'decimal', ...roving }}
      />
      <ToolbarButton tabIndex={-1} icon={<OfficeIcon name="add" size={16} />} label={`${label} +`} className="size-7 min-w-7" onClick={() => onChange(clamp(value + 1))} />
    </div>
  )
}
