import { useState, useSyncExternalStore } from 'react'
import { useT } from '@/i18n'
import { SegmentedIcons, Surface, ToolbarButton } from '@/ui/kit'
import type { BoundCommand } from '../commands/types'
import { formatShortcut } from '../commands/shortcuts'
import { useShortcutStyle } from '../shell/shortcutStyle'
import { setAlign } from './commands/paragraph'
import type { DocsEngine } from './engine/DocsEngine'
import { OfficeIcon, useRovingProps, type OfficeIconName } from './sharedShell'
import type { Align } from './wire'

const CHOICES: readonly { align: Align; command: string; icon: OfficeIconName }[] = [
  { align: 'left', command: 'alignLeft', icon: 'format_align_left' },
  { align: 'center', command: 'alignCenter', icon: 'format_align_center' },
  { align: 'right', command: 'alignRight', icon: 'format_align_right' },
  { align: 'justify', command: 'alignJustify', icon: 'format_align_justify' },
]

type Props = { engine: DocsEngine; commands: ReadonlyMap<string, BoundCommand> }

export function AlignPicker({ engine, commands }: Props) {
  const t = useT()
  const style = useShortcutStyle()
  const roving = useRovingProps('align')
  const toolbar = useSyncExternalStore(engine.subscribe, engine.getToolbar, engine.getToolbar)
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const current = CHOICES.find((choice) => choice.align === toolbar.align) ?? CHOICES[0]
  if (!current) return null
  return (
    <>
      <ToolbarButton {...roving} icon={<OfficeIcon name={current.icon} size={20} />} label={t('office.cmd.align')} menu width={44} onClick={(event) => setAnchor(event.currentTarget)} />
      <Surface open={anchor !== null} anchor={anchor} onClose={() => setAnchor(null)} label={t('office.cmd.align')} restoreFocus={false} padding={4}>
        <SegmentedIcons
          label={t('office.cmd.align')}
          items={CHOICES.map((choice) => {
            const command = commands.get(choice.command)
            return { id: choice.align, icon: <OfficeIcon name={choice.icon} size={20} />, label: command ? t(command.label) : choice.align, shortcut: command?.shortcut ? formatShortcut(command.shortcut, style) : undefined, selected: choice.align === toolbar.align }
          })}
          onPick={(id) => {
            setAnchor(null)
            const choice = CHOICES.find((candidate) => candidate.align === id)
            if (choice) engine.exec(setAlign(choice.align))
          }}
        />
      </Surface>
    </>
  )
}
