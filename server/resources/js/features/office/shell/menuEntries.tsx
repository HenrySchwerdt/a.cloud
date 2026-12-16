import Box from '@mui/material/Box'
import type { Translator } from '@/i18n'
import type { MenuEntry } from '@/ui/Menu'
import { formatShortcut, type ShortcutStyle } from '../commands/shortcuts'
import type { BoundCommand } from '../commands/types'
import { OfficeIcon } from '../icons/OfficeIcon'
import type { MenuNode } from './types'

const LOOKS: Readonly<Record<string, { fontWeight?: number; fontStyle?: string; textDecoration?: string }>> = {
  bold: { fontWeight: 700 },
  italic: { fontStyle: 'italic' },
  underline: { textDecoration: 'underline' },
  strike: { textDecoration: 'line-through' },
}

export type CustomRenderers = Readonly<Record<string, (close: () => void) => React.ReactNode>>

type Context = { t: Translator; commands: ReadonlyMap<string, BoundCommand>; style: ShortcutStyle; custom: CustomRenderers; close: () => void }

export function menuEntries(nodes: readonly MenuNode[], context: Context, path = 'm'): MenuEntry[] {
  return nodes.flatMap((node, index): MenuEntry[] => {
    const id = `${path}-${index}`
    if (node.kind === 'separator') return [{ kind: 'separator', id }]
    if (node.kind === 'custom') {
      const render = context.custom[node.id]
      return render ? [{ kind: 'node', id, node: render(context.close) }] : []
    }
    if (node.kind === 'submenu') {
      return [{ id, label: context.t(node.label), icon: node.icon ? <OfficeIcon name={node.icon} size={20} /> : undefined, submenu: menuEntries(node.entries, context, id) }]
    }
    const command = context.commands.get(node.id)
    if (!command?.visible) return []
    const look = LOOKS[command.id]
    const label = context.t(command.label)
    return [
      {
        id: command.id,
        label: look ? (
          <Box component="span" sx={look}>
            {label}
          </Box>
        ) : (
          label
        ),
        text: label,
        icon: command.icon ? <OfficeIcon name={command.icon} size={20} /> : undefined,
        checked: command.active ? true : undefined,
        shortcut: command.shortcut ? formatShortcut(command.shortcut, context.style) : undefined,
        disabled: !command.enabled,
        onSelect: command.run,
      },
    ]
  })
}
