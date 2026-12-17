import { AlignCenterIcon, AlignLeftIcon, AlignRightIcon, BoldIcon, ItalicIcon, ListIcon, ListOrderedIcon, Redo2Icon, Undo2Icon, UnderlineIcon } from 'lucide-react'
import { useSyncExternalStore, type ComponentType } from 'react'
import { buildMenu, type MenuTab } from './engine/commands'
import type { EngineSession } from './engine/session'
import type { CommandDescriptor } from './engine/types'
import { Menu, type MenuEntry } from '@/ui/Menu'
import { Button } from '@/ui/Button'
import { ToolbarButton } from '@/ui/kit'
import { ToolbarDivider } from '@/ui/ToolbarDivider'

type Tool = { id: string; icon: ComponentType<{ className?: string }> } | 'divider'

const TOOLS: readonly Tool[] = [
  { id: 'edit.undo', icon: Undo2Icon },
  { id: 'edit.redo', icon: Redo2Icon },
  'divider',
  { id: 'format.bold', icon: BoldIcon },
  { id: 'format.italic', icon: ItalicIcon },
  { id: 'format.underline', icon: UnderlineIcon },
  'divider',
  { id: 'para.alignLeft', icon: AlignLeftIcon },
  { id: 'para.alignCenter', icon: AlignCenterIcon },
  { id: 'para.alignRight', icon: AlignRightIcon },
  'divider',
  { id: 'para.bullets', icon: ListIcon },
  { id: 'para.numbering', icon: ListOrderedIcon },
]

const TABS = ['Home', 'Insert', 'Layout', 'References', 'Review', 'View'] as const

function entryFor(session: EngineSession, command: CommandDescriptor): MenuEntry {
  return {
    id: command.id,
    label: command.label,
    shortcut: command.shortcut.split(' / ')[0] || undefined,
    disabled: !command.enabled || !command.replayable,
    onSelect: () => session.run(command.id, {}),
  }
}

function tabEntries(session: EngineSession, tab: MenuTab): MenuEntry[] {
  return tab.groups.flatMap((group, index): MenuEntry[] => [
    ...(index > 0 ? [{ kind: 'separator' as const, id: `sep-${group.name}` }] : []),
    { kind: 'heading' as const, id: `head-${group.name}`, label: group.name || tab.name },
    ...group.commands.filter((command) => command.replayable && !command.params.includes('required')).slice(0, 30).map((command) => entryFor(session, command)),
  ])
}

export function EditorToolbar({ session, readOnly }: { session: EngineSession; readOnly: boolean }) {
  const commands = useSyncExternalStore(session.subscribe, session.commands)
  const state = useSyncExternalStore(session.subscribe, session.state)
  return (
    <div className="flex flex-col gap-1 border-b border-border bg-background px-3 py-1">
      <div className="flex items-center gap-1 overflow-x-auto" role="menubar" aria-label="Menus">
        {buildMenu(commands, TABS).map((tab) => (
          <Menu key={tab.name} trigger={<Button variant="text" compact>{tab.name}</Button>} entries={tabEntries(session, tab)} />
        ))}
      </div>
      <div role="toolbar" aria-label="Formatting" className="flex items-center gap-1 overflow-x-auto">
        {TOOLS.map((tool, index) => {
          if (tool === 'divider') return <ToolbarDivider key={`d${index}`} />
          const command = commands.find((candidate) => candidate.id === tool.id)
          if (!command) return null
          const Icon = tool.icon
          const history = tool.id === 'edit.undo' ? !state.canUndo : tool.id === 'edit.redo' ? !state.canRedo : false
          return (
            <ToolbarButton
              key={tool.id}
              label={command.label}
              shortcut={command.shortcut.split(' / ')[0] || undefined}
              icon={<Icon className="size-4" />}
              disabled={readOnly || !command.enabled || history}
              onClick={() => session.run(tool.id, {})}
            />
          )
        })}
      </div>
    </div>
  )
}
