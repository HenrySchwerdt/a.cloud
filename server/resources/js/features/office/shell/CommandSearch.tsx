import Autocomplete from '@mui/material/Autocomplete'
import InputBase from '@mui/material/InputBase'
import { useT, type MessageKey } from '@/i18n'
import type { BoundCommand } from '../commands/types'
import { OfficeIcon } from '../icons/OfficeIcon'
import type { MenuNode, MenuSpec } from './types'

type Hit = { key: string; label: string; command: BoundCommand }

function collect(entries: readonly MenuNode[], path: string[], commands: ReadonlyMap<string, BoundCommand>, t: (key: MessageKey) => string, into: Hit[]): void {
  for (const entry of entries) {
    if (entry.kind === 'separator') continue
    if (entry.kind === 'submenu') {
      collect(entry.entries, [...path, t(entry.label)], commands, t, into)
      continue
    }
    const command = commands.get(entry.id)
    if (command?.enabled) into.push({ key: `${path.join('/')}/${entry.id}`, label: [...path, t(command.label)].join(' › '), command })
  }
}

type Props = { menus: readonly MenuSpec[]; commands: ReadonlyMap<string, BoundCommand> }

export function CommandSearch({ menus, commands }: Props) {
  const t = useT()
  const hits: Hit[] = []
  for (const menu of menus) collect(menu.entries, [t(menu.label)], commands, t, hits)
  return (
    <Autocomplete
      options={hits}
      value={null}
      blurOnSelect
      clearOnBlur
      autoHighlight
      handleHomeEndKeys
      getOptionLabel={(hit) => hit.label}
      getOptionKey={(hit) => hit.key}
      noOptionsText={t('office.searchNone')}
      onChange={(_, hit) => hit?.command.run()}
      slotProps={{ paper: { sx: { mt: 0.5, minWidth: 320 } }, popper: { placement: 'bottom-start' } }}
      sx={{ width: 100, flex: 'none', '&:focus-within': { width: 240 }, transition: 'width 150ms' }}
      renderInput={(params) => (
        <InputBase
          id={params.id}
          ref={params.slotProps.input.ref}
          onMouseDown={params.slotProps.input.onMouseDown}
          slotProps={{ input: { ...params.slotProps.htmlInput, 'aria-label': t('office.searchLabel') } }}
          placeholder={t('office.search')}
          startAdornment={<OfficeIcon name="search" size={20} sx={{ mx: 1, color: 'text.primary' }} />}
          sx={{ height: 28, borderRadius: '14px', bgcolor: 'background.paper', fontSize: 14, width: '100%', pr: 1, '& input::placeholder': { color: 'text.primary', opacity: 1 } }}
        />
      )}
    />
  )
}
