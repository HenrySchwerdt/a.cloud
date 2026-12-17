import { useSyncExternalStore, type ReactNode } from 'react'
import { ToolbarButton } from '@/ui/kit'
import { ToolbarDivider } from '@/ui/ToolbarDivider'
import type { EngineSession } from '../engine/session'
import { execute, isBlocked, shortcutLabel, type Runner } from '../model/commandModel'
import type { EditorLabels } from '../labels'

type Props = { session: EngineSession; runner: Runner; labels: EditorLabels; apple: boolean; extra?: ReactNode }

export function EditorToolbar({ session, runner, labels, apple, extra }: Props) {
  const { adapter, format, readOnly } = runner
  const commands = useSyncExternalStore(session.subscribe, session.commands, session.commands)
  const state = useSyncExternalStore(session.subscribe, session.state, session.state)
  return (
    <div role="toolbar" aria-label={labels.formatting} className="flex min-h-control items-center gap-1 overflow-x-auto border-b border-border bg-background px-3 py-1">
      {adapter.tools.map((tool, index) => {
        if (tool.id === 'divider') return <ToolbarDivider key={`divider-${index}`} />
        const command = commands.find((candidate) => candidate.id === tool.id)
        if (!command || !('icon' in tool)) return null
        const Glyph = tool.icon
        const history = tool.id === 'edit.undo' ? !state.canUndo : tool.id === 'edit.redo' ? !state.canRedo : false
        return (
          <ToolbarButton
            key={tool.id}
            label={command.label}
            shortcut={shortcutLabel(command, apple)}
            icon={<Glyph className="size-4" />}
            pressed={adapter.checked(format, tool.id)}
            disabled={isBlocked(command, readOnly) || history}
            onClick={execute(runner, command)}
          />
        )
      })}
      {extra}
    </div>
  )
}
