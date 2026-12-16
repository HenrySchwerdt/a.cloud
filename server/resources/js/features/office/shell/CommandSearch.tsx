import { CommandPicker } from '@/ui/kit'
import { useT, type MessageKey } from '@/i18n'
import type { BoundCommand } from '../commands/types'
import { OfficeIcon } from '../icons/OfficeIcon'
import type { MenuNode, MenuSpec } from './types'

type Hit = { key: string; label: string; command: BoundCommand }

function collect(entries: readonly MenuNode[], path: string[], commands: ReadonlyMap<string, BoundCommand>, t: (key: MessageKey) => string, into: Hit[]): void {
  for (const entry of entries) {
    if (entry.kind === 'separator' || entry.kind === 'custom') continue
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
    <CommandPicker options={hits.map((hit) => ({ id: hit.key, label: hit.label }))}
      label={t('office.searchLabel')} placeholder={t('office.search')} emptyText={t('office.searchNone')}
      icon={<OfficeIcon name="search" size={20} />} onPick={(id) => hits.find((hit) => hit.key === id)?.command.run()} />
  )
}
