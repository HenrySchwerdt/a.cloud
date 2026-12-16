import { useT } from '@/i18n'
import { bindCommands } from '../commands/bind'
import type { BoundCommand, CommandDef, CommandHandlers, CommandState } from '../commands/types'
import { SHARED_COMMANDS } from '../commands/definitions'
import type { SessionActions } from '../session'
import { sharedHandlers } from './sharedHandlers'
import { useShortcutStyle } from './shortcutStyle'
import type { ToolContext } from './toolBuild'

export function useEditorChrome(own: readonly CommandDef[], actions: SessionActions, handlers: CommandHandlers, state: CommandState): { commands: ReadonlyMap<string, BoundCommand>; context: ToolContext } {
  const t = useT()
  const style = useShortcutStyle()
  const commands = bindCommands([...SHARED_COMMANDS, ...own], { ...sharedHandlers(actions), ...handlers }, state)
  return { commands, context: { t, commands, style } }
}
