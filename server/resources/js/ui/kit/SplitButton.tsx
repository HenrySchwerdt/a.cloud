import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import { Menu, type MenuEntry } from '../Menu'
import type { IconName } from '../Icon'
import { ToolbarButton } from './ToolbarButton'

type Props = { icon: IconName | ReactElement; label: string; menuLabel: string; shortcut?: string; pressed?: boolean; disabled?: boolean; entries: readonly MenuEntry[]; onPress: () => void }

export function SplitButton({ icon, label, menuLabel, shortcut, pressed, disabled, entries, onPress }: Props) {
  return (
    <Box sx={{ display: 'inline-flex' }}>
      <ToolbarButton icon={icon} label={label} shortcut={shortcut} pressed={pressed} disabled={disabled} onClick={onPress} />
      <Menu trigger={<ToolbarButton icon="arrow_drop_down" label={menuLabel} disabled={disabled} width={20} />} entries={entries} restoreFocus={false} />
    </Box>
  )
}
