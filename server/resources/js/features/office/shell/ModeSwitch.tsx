import { useT, type MessageKey } from '@/i18n'
import { Menu } from '@/ui/Menu'
import { ToolbarButton } from '@/ui/kit'
import { OfficeIcon, type OfficeIconName } from '../icons/OfficeIcon'
import type { ModeId } from './types'

type ModeEntry = { id: ModeId; icon: OfficeIconName; label: MessageKey; hint: MessageKey }

const MODES: readonly ModeEntry[] = [
  { id: 'edit', icon: 'edit', label: 'office.mode.edit', hint: 'office.mode.editHint' },
  { id: 'view', icon: 'visibility', label: 'office.mode.view', hint: 'office.mode.viewHint' },
]

type Props = { mode: ModeId; onChange: (mode: ModeId) => void }

export function ModeSwitch({ mode, onChange }: Props) {
  const t = useT()
  const current = MODES.find((entry) => entry.id === mode) ?? MODES[0]
  if (!current) return null
  return (
    <Menu
      align="end"
      restoreFocus={false}
      trigger={<ToolbarButton data-roving="mode" icon={<OfficeIcon name={current.icon} size={20} />} label={t('office.mode')} text={t(current.label)} menu />}
      entries={MODES.map((entry) => ({
        id: entry.id,
        label: t(entry.label),
        description: t(entry.hint),
        icon: <OfficeIcon name={entry.icon} size={20} />,
        checked: entry.id === mode,
        onSelect: () => onChange(entry.id),
      }))}
    />
  )
}
