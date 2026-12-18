import { useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { EllipsisIcon } from 'lucide-react'
import { Button } from '@/ui/Button'
import { Menu } from '@/ui/Menu'
import { ToolbarButton } from '@/ui/kit'
import { useElementSize } from '@/ui/hooks/useElementSize'
import type { MenuGroup } from '../engine/commands'
import type { EngineSession } from '../engine/session'
import type { CommandDescriptor } from '../engine/types'
import { entryFor, execute, isBlocked, isPlain, menuTabs, shortcutLabel, type Runner } from '../model/commandModel'

type Props = { session: EngineSession; runner: Runner; apple: boolean; extras: Readonly<Record<string, ReactNode>>; extraWidth: number; trailing?: ReactNode }

function quickWidth(count: number): number {
  return count * 36 + 25
}

const BUTTON_PX = 36
const DIVIDER_PX = 25
const PAD_PX = 24

function Divider() {
  return <span aria-hidden className="mx-2 h-5 w-px shrink-0 bg-border" />
}

function widthOf(group: MenuGroup, runner: Runner): number {
  const quick = new Set(runner.adapter.quick.map((tool) => tool.id))
  const plain = group.commands.filter((command) => isPlain(command) && !quick.has(command.id))
  const icons = plain.filter((command) => runner.adapter.icons[command.id] !== undefined).length
  const rest = plain.length - icons
  const menu = rest > 0 ? (icons > 0 ? 52 : runner.labels.group(group.name).length * 8 + 48) : 0
  const caption = runner.labels.group(group.name).length * 7 + 12
  const single = plain.length === 1 && icons === 1 ? plain[0] : undefined
  const labelWidth = single ? runner.labels.command(single.id, single.label).length * 7 + 8 : 0
  return Math.max(icons * BUTTON_PX + menu + labelWidth, caption) + DIVIDER_PX
}

function fitting(groups: readonly MenuGroup[], runner: Runner, available: number): { shown: MenuGroup[]; hidden: MenuGroup[] } {
  const shown: MenuGroup[] = []
  let used = 0
  let at = 0
  for (; at < groups.length; at += 1) {
    const group = groups[at]
    if (!group) continue
    const cost = widthOf(group, runner)
    if (used + cost > available - 56) break
    used += cost
    shown.push(group)
  }
  return { shown, hidden: groups.slice(at) }
}

type ButtonProps = { command: CommandDescriptor; runner: Runner; apple: boolean; pressed: boolean | undefined; disabled: boolean; showLabel: boolean }

function CommandButton({ command, runner, apple, pressed, disabled, showLabel }: ButtonProps) {
  const Glyph = runner.adapter.icons[command.id]
  if (!Glyph) return null
  const label = runner.labels.command(command.id, command.label)
  return <ToolbarButton label={label} text={showLabel ? label : undefined} shortcut={shortcutLabel(command, apple)} icon={<Glyph className="size-4" />} pressed={pressed} disabled={disabled} onClick={execute(runner, command)} />
}

function Group({ group, runner, apple, history }: { group: MenuGroup; runner: Runner; apple: boolean; history: { undo: boolean; redo: boolean } }) {
  const quick = new Set(runner.adapter.quick.map((tool) => tool.id))
  const plain = group.commands.filter((command) => isPlain(command) && !quick.has(command.id))
  const shown = plain.filter((command) => runner.adapter.icons[command.id] !== undefined)
  const rest = plain.filter((command) => runner.adapter.icons[command.id] === undefined)
  const name = runner.labels.group(group.name)
  if (plain.length === 0) return null
  return (
    <div role="group" aria-label={name} className="flex shrink-0 flex-col items-center">
      <div className="flex min-h-control items-center gap-1">
      {shown.map((command) => (
        <CommandButton key={command.id} command={command} runner={runner} apple={apple} showLabel={plain.length === 1} pressed={runner.adapter.checked(runner.format, command.id)} disabled={isBlocked(command, runner.readOnly, runner.collab) || (command.id === 'edit.undo' && !history.undo) || (command.id === 'edit.redo' && !history.redo)} />
      ))}
      {rest.length > 0 ? (
        <Menu
          trigger={shown.length > 0 ? <ToolbarButton label={name} icon={<EllipsisIcon className="size-4" />} menu /> : <ToolbarButton label={name} text={name} menu />}
          entries={rest.map((command) => entryFor(command, runner, apple))}
        />
      ) : null}
      </div>
      <span aria-hidden className="px-1 text-xs text-muted-foreground">{name}</span>
    </div>
  )
}

export function EditorRibbon({ session, runner, apple, extras, extraWidth, trailing }: Props) {
  const row = useRef<HTMLDivElement>(null)
  const size = useElementSize(row)
  const commands = useSyncExternalStore(session.subscribe, session.commands, session.commands)
  const state = useSyncExternalStore(session.subscribe, session.state, session.state)
  const [chosen, choose] = useState<string | null>(null)
  const tabs = menuTabs(commands, runner.adapter)
  const active = tabs.find((tab) => tab.name === chosen) ?? tabs[0]
  const extra = active ? extras[active.name] : undefined
  const reserved = quickWidth(runner.adapter.quick.length) + (extra && size.width >= 720 ? extraWidth : 0)
  const { shown, hidden } = fitting(active?.groups ?? [], runner, size.width - PAD_PX - reserved)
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
      <div ref={row} role="toolbar" aria-label={runner.labels.formatting} className="flex min-h-14 items-center gap-1 overflow-hidden px-3 py-1">
        <span className="flex shrink-0 flex-col items-center">
        <span className="flex min-h-control items-center gap-1">
        {quick.map(({ command, Glyph }) => (
          <ToolbarButton key={command.id} label={runner.collab && (command.id === 'edit.undo' || command.id === 'edit.redo') ? runner.labels.undoShared : runner.labels.command(command.id, command.label)} shortcut={shortcutLabel(command, apple)} icon={<Glyph className="size-4" />} disabled={isBlocked(command, runner.readOnly, runner.collab) || (runner.collab && (command.id === 'edit.undo' || command.id === 'edit.redo')) || (command.id === 'edit.undo' && !state.canUndo) || (command.id === 'edit.redo' && !state.canRedo)} onClick={execute(runner, command)} />
        ))}
        </span>
        <span aria-hidden className="px-1 text-xs text-muted-foreground">{runner.labels.quickAccess}</span>
        </span>
        <Divider />
        {extra && size.width >= 720 ? <span className="flex shrink-0 items-center gap-1">{extra}<Divider /></span> : null}
        {shown.map((group, index) => (
          <span key={group.name} className="flex shrink-0 items-center gap-1">
            {index > 0 ? <Divider /> : null}
            <Group group={group} runner={runner} apple={apple} history={{ undo: state.canUndo, redo: state.canRedo }} />
          </span>
        ))}
        {hidden.length > 0 ? (
          <Menu
            trigger={<ToolbarButton label={runner.labels.more} icon={<EllipsisIcon className="size-4" />} menu />}
            entries={hidden.map((group) => ({ id: group.name, label: runner.labels.group(group.name), submenu: group.commands.filter(isPlain).map((command) => entryFor(command, runner, apple)) }))}
          />
        ) : null}
      </div>
    </div>
  )
}
