import { useSyncExternalStore } from 'react'
import Box from '@mui/material/Box'
import { OfficeIcon, STYLE_CHOICES, insertTable, setStyle, toggle, toggleList, type DocsEngine } from '@/features/office'
import { useT, type MessageKey } from '@/i18n'
import { Menu, type MenuEntry } from '@/ui/Menu'
import { Select, ToolbarButton } from '@/ui/kit'
import { SLASH_ITEMS, type SlashActions } from './slash'

type Props = { engine: DocsEngine; actions: SlashActions; onLink: () => void; compact: boolean }

const STYLE_LABEL: Record<string, MessageKey> = { Normal: 'rt.style.Normal', Heading1: 'rt.style.Heading1', Heading2: 'rt.style.Heading2', Heading3: 'rt.style.Heading3' }
const STYLE_IDS = Object.keys(STYLE_LABEL)

export function Toolbar({ engine, actions, onLink, compact }: Props) {
  const t = useT()
  const state = useSyncExternalStore(engine.subscribe, engine.getToolbar, engine.getToolbar)
  const styleOptions = STYLE_CHOICES.filter((choice) => STYLE_IDS.includes(choice.style.id)).map((choice) => ({ value: choice.style.id, label: t(STYLE_LABEL[choice.style.id] ?? 'rt.style.Normal') }))
  const insert: MenuEntry[] = SLASH_ITEMS.filter((item) => !item.id.startsWith('h')).map((item) => ({ id: item.id, label: t(item.label), icon: item.icon, description: t(item.hint), onSelect: () => item.run(engine, actions) }))
  const keep = (event: { preventDefault: () => void }) => event.preventDefault()
  return (
    <Box role="toolbar" aria-label={t('rt.toolbar')} sx={{ display: 'flex', alignItems: 'center', gap: 0.25, flexWrap: 'wrap' }}>
      <ToolbarButton icon={<OfficeIcon name="undo" />} label={t('rt.undo')} shortcut="Ctrl+Z" disabled={!state.canUndo} onMouseDown={keep} onClick={() => void engine.undo()} />
      <ToolbarButton icon={<OfficeIcon name="redo" />} label={t('rt.redo')} shortcut="Ctrl+Y" disabled={!state.canRedo} onMouseDown={keep} onClick={() => void engine.redo()} />
      <Select
        label={t('rt.style')}
        value={STYLE_IDS.includes(state.style.id) ? state.style.id : 'Normal'}
        options={styleOptions}
        width={120}
        onChange={(id) => {
          const choice = STYLE_CHOICES.find((entry) => entry.style.id === id)
          if (choice) engine.exec(setStyle(choice.style, engine.resolver))
        }}
      />
      <ToolbarButton icon={<OfficeIcon name="format_bold" />} label={t('rt.bold')} shortcut="Ctrl+B" pressed={state.bold} onMouseDown={keep} onClick={() => void engine.exec(toggle('bold'))} />
      <ToolbarButton icon={<OfficeIcon name="format_italic" />} label={t('rt.italic')} shortcut="Ctrl+I" pressed={state.italic} onMouseDown={keep} onClick={() => void engine.exec(toggle('italic'))} />
      <ToolbarButton icon={<OfficeIcon name="format_underlined" />} label={t('rt.underline')} shortcut="Ctrl+U" pressed={state.underline} onMouseDown={keep} onClick={() => void engine.exec(toggle('underline'))} />
      <ToolbarButton icon={<OfficeIcon name="link" />} label={t('rt.link')} shortcut="Ctrl+K" pressed={state.link !== null} onMouseDown={keep} onClick={onLink} />
      <ToolbarButton icon={<OfficeIcon name="format_list_bulleted" />} label={t('rt.slash.bullets')} pressed={state.list === 'bullet'} onMouseDown={keep} onClick={() => void engine.exec(toggleList('bullet'))} />
      <ToolbarButton icon={<OfficeIcon name="format_list_numbered" />} label={t('rt.slash.numbers')} pressed={state.list === 'ordered'} onMouseDown={keep} onClick={() => void engine.exec(toggleList('ordered'))} />
      {compact ? null : <ToolbarButton icon={<OfficeIcon name="checklist" />} label={t('rt.slash.todo')} pressed={state.list === 'check'} onMouseDown={keep} onClick={() => void engine.exec(toggleList('check'))} />}
      {compact ? null : <ToolbarButton icon={<OfficeIcon name="table_chart" />} label={t('rt.slash.table')} onMouseDown={keep} onClick={() => void engine.exec(insertTable(3, 3, 460))} />}
      <Menu restoreFocus={false} trigger={<ToolbarButton icon={<OfficeIcon name="add" />} label={t('rt.insertMenu')} text={t('rt.insertMenu')} menu />} entries={insert} />
    </Box>
  )
}
