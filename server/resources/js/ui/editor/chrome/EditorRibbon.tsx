import { useState, useSyncExternalStore, type ReactNode } from 'react'
import { EllipsisIcon } from 'lucide-react'
import { Button } from '@/ui/Button'
import { Menu } from '@/ui/Menu'
import { ToolbarButton } from '@/ui/kit'
import { ToolbarDivider } from '@/ui/ToolbarDivider'
import type { MenuGroup } from '../engine/commands'
import type { EngineSession } from '../engine/session'
import type { CommandDescriptor } from '../engine/types'
import { entryFor, execute, isBlocked, isPlain, menuTabs, shortcutLabel, type Runner } from '../model/commandModel'

type Props = { session: EngineSession; runner: Runner; apple: boolean; extra?: ReactNode; trailing?: ReactNode }

type ButtonProps = { command: CommandDescriptor; runner: Runner; apple: boolean; pressed: boolean | undefined; disabled: boolean }

function CommandButton({ command, runner, apple, pressed, disabled }: ButtonProps) {
  const Glyph = runner.adapter.icons[command.id]
  if (!Glyph) return null
  return <ToolbarButton label={runner.labels.command(command.id, command.label)} shortcut={shortcutLabel(command, apple)} icon={<Glyph className="size-4" />} pressed={pressed} disabled={disabled} onClick={execute(runner, command)} />
}

function Group({ group, runner, apple, history }: { group: MenuGroup; runner: Runner; apple: boolean; history: { undo: boolean; redo: boolean } }) {
  const quick = new Set(runner.adapter.quick.map((tool) => tool.id))
  const plain = group.commands.filter((command) => isPlain(command) && !quick.has(command.id))
  const shown = plain.filter((command) => runner.adapter.icons[command.id] !== undefined)
  const rest = plain.filter((command) => runner.adapter.icons[command.id] === undefined)
  const name = runner.labels.group(group.name)
  if (plain.length === 0) return null
  return (
    <div role="group" aria-label={name} className="flex shrink-0 items-center gap-1">
      {shown.map((command) => (
        <CommandButton key={command.id} command={command} runner={runner} apple={apple} pressed={runner.adapter.checked(runner.format, command.id)} disabled={isBlocked(command, runner.readOnly) || (command.id === 'edit.undo' && !history.undo) || (command.id === 'edit.redo' && !history.redo)} />
      ))}
      {rest.length > 0 ? (
        <Menu
          trigger={shown.length > 0 ? <ToolbarButton label={name} icon={<EllipsisIcon className="size-4" />} menu /> : <ToolbarButton label={name} text={name} menu />}
          entries={rest.map((command) => entryFor(command, runner, apple))}
        />
      ) : null}
    </div>
  )
}

export function EditorRibbon({ session, runner, apple, extra, trailing }: Props) {
  const commands = useSyncExternalStore(session.subscribe, session.commands, session.commands)
  const state = useSyncExternalStore(session.subscribe, session.state, session.state)
  const [chosen, choose] = useState<string | null>(null)
  const tabs = menuTabs(commands, runner.adapter)
  const active = tabs.find((tab) => tab.name === chosen) ?? tabs[0]
  const quick = runner.adapter.quick.flatMap((tool) => {
    const command = commands.find((candidate) => candidate.id === tool.id)
    return command && 'icon' in tool ? [{ command, Glyph: tool.icon }] : []
  })
  return (
    <div className="border-b border-border bg-background">
      <div role="tablist" aria-label={runner.labels.menus} className="flex min-h-control items-center gap-1 overflow-x-auto px-3 pt-1">
        {tabs.map((tab) => (
          <Button key={tab.name} variant="text" compact role="tab" aria-selected={tab.name === active?.name} className={tab.name === active?.name ? 'bg-accent' : undefined} onClick={() => choose(tab.name)}>
            {runner.labels.tab(tab.name)}
          </Button>
        ))}
        <span className="flex-1" />
        {trailing}
      </div>
      <div role="toolbar" aria-label={runner.labels.formatting} className="flex min-h-control items-center gap-1 overflow-x-auto px-3 py-1">
        <span className="flex shrink-0 items-center gap-1">
        {quick.map(({ command, Glyph }) => (
          <ToolbarButton key={command.id} label={runner.labels.command(command.id, command.label)} shortcut={shortcutLabel(command, apple)} icon={<Glyph className="size-4" />} disabled={isBlocked(command, runner.readOnly) || (command.id === 'edit.undo' && !state.canUndo) || (command.id === 'edit.redo' && !state.canRedo)} onClick={execute(runner, command)} />
        ))}
        </span>
        <ToolbarDivider />
        {active?.name === runner.adapter.tabs[0] ? <span className="flex shrink-0 items-center gap-1">{extra}<ToolbarDivider /></span> : null}
        {active?.groups.map((group, index) => (
          <span key={group.name} className="flex shrink-0 items-center gap-1">
            {index > 0 ? <ToolbarDivider /> : null}
            <Group group={group} runner={runner} apple={apple} history={{ undo: state.canUndo, redo: state.canRedo }} />
          </span>
        ))}
      </div>
    </div>
  )
}
