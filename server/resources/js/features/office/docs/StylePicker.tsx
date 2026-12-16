import { useSyncExternalStore } from 'react'
import Box from '@mui/material/Box'
import { useT, type MessageKey } from '@/i18n'
import { Menu, type MenuEntry } from '@/ui/Menu'
import { ToolbarButton } from '@/ui/kit'
import type { BoundCommand } from '../commands/types'
import { formatShortcut } from '../commands/shortcuts'
import { useShortcutStyle } from '../shell/shortcutStyle'
import { STYLE_CHOICES, setStyle } from './commands/styles'
import type { DocsEngine } from './engine/DocsEngine'
import { fontStack } from './schema/fonts'
import { OfficeIcon, useRovingProps } from './sharedShell'

const NAMES: Record<string, MessageKey> = {
  Normal: 'office.cmd.style.normal',
  Title: 'office.cmd.style.title',
  Subtitle: 'office.cmd.style.subtitle',
  Heading1: 'office.cmd.style.h1',
  Heading2: 'office.cmd.style.h2',
  Heading3: 'office.cmd.style.h3',
}

type Props = { engine: DocsEngine; commands: ReadonlyMap<string, BoundCommand>; width: number }

export function StylePicker({ engine, commands, width }: Props) {
  const t = useT()
  const shortcutStyle = useShortcutStyle()
  const roving = useRovingProps('style')
  const toolbar = useSyncExternalStore(engine.subscribe, engine.getToolbar, engine.getToolbar)
  const nameOf = (id: string): string => {
    const key = NAMES[id]
    return key ? t(key) : (engine.resolver.styleById(id)?.name ?? id)
  }
  const entries: MenuEntry[] = [
    ...STYLE_CHOICES.map(({ command, style }): MenuEntry => {
      const look = engine.resolver.resolve(style.id === 'Normal' ? null : style.id, style.level)
      const shortcut = commands.get(command)?.shortcut
      const size = Math.min(22, Math.max(11, look.run.fontSize ?? engine.resolver.defaults.fontSize))
      return {
        id: style.id,
        label: (
          <Box component="span" sx={{ fontFamily: fontStack(look.run.fontFamily ?? engine.resolver.defaults.fontFamily), fontSize: size, fontWeight: look.run.bold ? 700 : 400, fontStyle: look.run.italic ? 'italic' : 'normal', color: look.run.color ?? 'text.primary', whiteSpace: 'nowrap', lineHeight: 1.3 }}>
            {nameOf(style.id)}
          </Box>
        ),
        text: nameOf(style.id),
        checked: style.id === toolbar.style.id,
        shortcut: shortcut ? formatShortcut(shortcut, shortcutStyle) : undefined,
        onSelect: () => void engine.exec(setStyle(style, engine.resolver)),
        submenu: [
          { id: `${style.id}-apply`, label: t('office.style.apply', { name: nameOf(style.id) }), onSelect: () => void engine.exec(setStyle(style, engine.resolver)) },
          { id: `${style.id}-update`, label: t('office.style.update', { name: nameOf(style.id) }), onSelect: () => engine.updateStyleFromSelection(style.id) },
        ],
      }
    }),
    { kind: 'separator', id: 'sep' },
    { id: 'default', label: t('office.style.saveDefault'), icon: <OfficeIcon name="text_increase" size={20} />, onSelect: () => engine.makeSelectionDefault() },
    { id: 'reset', label: t('office.style.reset'), icon: <OfficeIcon name="format_clear" size={20} />, onSelect: () => engine.resetStyles() },
  ]
  return <Menu restoreFocus={false} trigger={<ToolbarButton {...roving} label={t('office.cmd.paragraphStyle')} text={nameOf(toolbar.style.id)} menu width={width} />} entries={entries} />
}
