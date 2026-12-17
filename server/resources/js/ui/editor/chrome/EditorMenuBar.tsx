import { useSyncExternalStore } from 'react'
import { SearchIcon } from 'lucide-react'
import { Button } from '@/ui/Button'
import { Menu } from '@/ui/Menu'
import type { EngineSession } from '../engine/session'
import { menuTabs, tabEntries, type Runner } from '../model/commandModel'
import type { EditorLabels } from '../labels'

type Props = { session: EngineSession; runner: Runner; labels: EditorLabels; apple: boolean; onPalette: () => void }

export function EditorMenuBar({ session, runner, labels, apple, onPalette }: Props) {
  const commands = useSyncExternalStore(session.subscribe, session.commands, session.commands)
  return (
    <div className="flex min-h-control items-center gap-1 border-b border-border bg-background px-3 py-1">
      <div role="menubar" aria-label={labels.menus} className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto">
        {menuTabs(commands, runner.adapter).map((tab) => (
          <Menu key={tab.name} trigger={<Button variant="text" compact>{tab.name}</Button>} entries={tabEntries(tab, runner, apple)} />
        ))}
      </div>
      <Button variant="outlined" compact icon={SearchIcon} onClick={onPalette} aria-label={labels.paletteOpen}>
        {labels.paletteOpen}
      </Button>
    </div>
  )
}
