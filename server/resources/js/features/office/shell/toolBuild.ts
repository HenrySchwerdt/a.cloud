import type { Translator } from '@/i18n'
import type { BoundCommand } from '../commands/types'
import { formatShortcut, type ShortcutStyle } from '../commands/shortcuts'
import type { ToolItem, ToolOption } from './types'

export type ToolContext = {
  t: Translator
  commands: ReadonlyMap<string, BoundCommand>
  style: ShortcutStyle
}

export const divider = (id: string): ToolItem => ({ kind: 'divider', id })

export function commandButton(ctx: ToolContext, id: string, extra: { editing?: boolean } = {}): ToolItem[] {
  const command = ctx.commands.get(id)
  if (!command?.icon || !command.visible) return []
  return [
    {
      kind: 'button',
      id,
      icon: command.icon,
      label: ctx.t(command.label),
      hint: command.shortcut ? formatShortcut(command.shortcut, ctx.style) : undefined,
      active: command.active,
      disabled: !command.enabled,
      editing: extra.editing ?? true,
      onPress: command.run,
    },
  ]
}

export function commandOptions(ctx: ToolContext, ids: readonly string[]): ToolOption[] {
  return ids.flatMap((id) => {
    const command = ctx.commands.get(id)
    if (!command?.visible) return []
    return [{ id, label: ctx.t(command.label), selected: command.active ? true : undefined, onSelect: command.run }]
  })
}

export function commandDropdown(ctx: ToolContext, id: string, options: readonly string[]): ToolItem[] {
  const command = ctx.commands.get(id)
  if (!command?.icon || !command.visible) return []
  return [{ kind: 'dropdown', id, icon: command.icon, label: ctx.t(command.label), options: commandOptions(ctx, options), editing: true }]
}

export const buttons = (ctx: ToolContext, ...ids: string[]): ToolItem[] => ids.flatMap((id) => commandButton(ctx, id))
