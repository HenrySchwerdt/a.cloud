import type { MenuEntry } from '@/ui/Menu'
import type { PaletteGroup, PaletteItem } from '@/ui/CommandPalette'
import { buildMenu, type MenuGroup, type MenuTab } from '../engine/commands'
import type { CommandDescriptor } from '../engine/types'
import type { EditorAdapter } from '../adapter'
import type { FormatState } from './formatState'

export type Runner = {
  run: (id: string, params?: unknown) => void
  readOnly: boolean
  format: FormatState
  adapter: EditorAdapter
  openPanel: (panel: string) => void
}

const KEY = /"(\w+)"(\?)?\s*:/g

export function needsParams(command: CommandDescriptor): boolean {
  for (const match of command.params.matchAll(KEY)) if (match[2] !== '?') return true
  return false
}

const SILENT = /dialog|pane$|^font\.|^tools\.|^view\.state|^layout\.section$|^format\.state$/i

export function isPlain(command: CommandDescriptor): boolean {
  return !needsParams(command) && !SILENT.test(command.id)
}

export function isBlocked(command: CommandDescriptor, readOnly: boolean): boolean {
  return !command.enabled || (readOnly && command.replayable)
}

export function shortcutLabel(command: CommandDescriptor, apple: boolean): string | undefined {
  const first = command.shortcut.split(' / ')[0]
  if (!first) return undefined
  return apple ? first.replace('Mod+', '⌘').replace('Alt+', '⌥').replace('Shift+', '⇧') : first.replace('Mod+', 'Ctrl+')
}

export function execute(runner: Runner, command: CommandDescriptor): () => void {
  const panel = runner.adapter.panelCommands[command.id]
  return () => (panel ? runner.openPanel(panel) : runner.run(command.id, {}))
}

export function entryFor(command: CommandDescriptor, runner: Runner, apple: boolean): MenuEntry {
  const icon = runner.adapter.icons[command.id]
  const checked = runner.adapter.checked(runner.format, command.id)
  return {
    id: command.id,
    label: command.label,
    icon,
    checked,
    shortcut: shortcutLabel(command, apple),
    disabled: isBlocked(command, runner.readOnly),
    onSelect: execute(runner, command),
  }
}

function groupEntry(group: MenuGroup, tab: string, runner: Runner, apple: boolean): MenuEntry | null {
  const items = group.commands.filter(isPlain)
  if (items.length === 0) return null
  return {
    id: `${tab}:${group.name}`,
    label: group.name || tab,
    submenu: items.map((command) => entryFor(command, runner, apple)),
  }
}

export function tabEntries(tab: MenuTab, runner: Runner, apple: boolean): MenuEntry[] {
  return tab.groups.flatMap((group) => {
    const entry = groupEntry(group, tab.name, runner, apple)
    return entry ? [entry] : []
  })
}

export function menuTabs(commands: readonly CommandDescriptor[], adapter: EditorAdapter): MenuTab[] {
  return buildMenu(commands, adapter.tabs)
}

function matches(command: CommandDescriptor, words: readonly string[]): boolean {
  const haystack = `${command.label} ${command.location} ${command.id}`.toLowerCase()
  return words.every((word) => haystack.includes(word))
}

function score(command: CommandDescriptor, query: string): number {
  const label = command.label.toLowerCase()
  if (label === query) return 0
  if (label.startsWith(query)) return 1
  return label.includes(query) ? 2 : 3
}

const LIMIT = 60

export function paletteGroups(commands: readonly CommandDescriptor[], query: string, runner: Runner, apple: boolean): PaletteGroup[] {
  const text = query.trim().toLowerCase()
  const words = text.split(/\s+/).filter(Boolean)
  const tabs = runner.adapter.tabs
  const found = commands
    .filter((command) => isPlain(command) && tabs.includes(command.location.split('›')[0]?.trim() ?? ''))
    .filter((command) => !isBlocked(command, runner.readOnly) && matches(command, words))
    .sort((a, b) => score(a, text) - score(b, text) || a.label.localeCompare(b.label))
    .slice(0, LIMIT)
  const byTab = new Map<string, PaletteItem[]>()
  for (const command of found) {
    const tab = command.location.split('›')[0]?.trim() ?? ''
    const items = byTab.get(tab) ?? []
    items.push({ id: command.id, label: command.label, hint: shortcutLabel(command, apple) ?? command.location.split('›').slice(1).join('›').trim(), icon: runner.adapter.icons[command.id], onSelect: execute(runner, command) })
    byTab.set(tab, items)
  }
  return [...byTab].map(([tab, items]) => ({ id: tab, heading: tab, items }))
}
