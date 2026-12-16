import { useSyncExternalStore } from 'react'
import Box from '@mui/material/Box'
import { undo, redo } from 'prosemirror-history'
import { ToolbarButton } from '@/ui/kit'
import { OfficeIcon, type OfficeIconName } from '@/features/office/icons/OfficeIcon'
import { clearFormatting, setStyle, STYLE_CHOICES, toggle, toggleList, type DocsEngine } from '@/features/office/docs/compact'

export type FormatLabels = { toolbar: string; bold: string; italic: string; underline: string; strike: string; bullets: string; numbers: string; checks: string; heading: string; clear: string; undo: string; redo: string; link: string }

type Props = { engine: DocsEngine; labels: FormatLabels; onLink: () => void }

type ToolProps = { icon: OfficeIconName; label: string; pressed?: boolean; disabled?: boolean; onClick: () => void }

function Tool({ icon, label, pressed, disabled, onClick }: ToolProps) {
  return <ToolbarButton icon={<OfficeIcon name={icon} size={20} />} label={label} pressed={pressed} disabled={disabled} onMouseDown={(event) => event.preventDefault()} onClick={onClick} />
}

export function FormatBar({ engine, labels, onLink }: Props) {
  const state = useSyncExternalStore(engine.subscribe, engine.getToolbar, engine.getToolbar)
  const heading = state.style.level !== null
  const normal = STYLE_CHOICES[0]
  const h2 = STYLE_CHOICES[4]
  return (
    <Box role="toolbar" aria-label={labels.toolbar} sx={{ display: 'flex', alignItems: 'center', gap: 0.25, flexWrap: 'wrap', px: 0.5, py: 0.25, borderBottom: '1px solid', borderColor: 'outlineVariant' }}>
      <Tool icon="undo" label={labels.undo} disabled={!state.canUndo} onClick={() => void engine.exec(undo)} />
      <Tool icon="redo" label={labels.redo} disabled={!state.canRedo} onClick={() => void engine.exec(redo)} />
      <Tool icon="title" label={labels.heading} pressed={heading} onClick={() => normal && h2 && engine.exec(setStyle(heading ? normal.style : h2.style, engine.resolver))} />
      <Tool icon="format_bold" label={labels.bold} pressed={state.bold} onClick={() => engine.exec(toggle('bold'))} />
      <Tool icon="format_italic" label={labels.italic} pressed={state.italic} onClick={() => engine.exec(toggle('italic'))} />
      <Tool icon="format_underlined" label={labels.underline} pressed={state.underline} onClick={() => engine.exec(toggle('underline'))} />
      <Tool icon="strikethrough_s" label={labels.strike} pressed={state.strike} onClick={() => engine.exec(toggle('strike'))} />
      <Tool icon="format_list_bulleted" label={labels.bullets} pressed={state.list === 'bullet'} onClick={() => engine.exec(toggleList('bullet'))} />
      <Tool icon="format_list_numbered" label={labels.numbers} pressed={state.list === 'ordered'} onClick={() => engine.exec(toggleList('ordered'))} />
      <Tool icon="checklist" label={labels.checks} pressed={state.list === 'check'} onClick={() => engine.exec(toggleList('check'))} />
      <Tool icon="link" label={labels.link} pressed={state.link !== null} onClick={onLink} />
      <Tool icon="format_clear" label={labels.clear} onClick={() => engine.exec(clearFormatting)} />
    </Box>
  )
}
