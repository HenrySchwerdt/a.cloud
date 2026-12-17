import { useSyncExternalStore } from 'react'
import { OfficeIcon, clearFormatting, setLink, toggle, type DocsEngine } from '@/features/office'
import { useT } from '@/i18n'
import { FloatingToolbar } from '@/ui/FloatingToolbar'
import type { Rect } from '@/ui/Floating'
import { ToolbarButton } from '@/ui/kit'

type Props = { engine: DocsEngine; onLink: () => void; onComment?: () => void }

function selectionRect(engine: DocsEngine): Rect | null {
  const view = engine.getView()
  if (!view || (!engine.isReadOnly() && !view.hasFocus())) return null
  const { from, to, empty } = view.state.selection
  if (empty) return null
  const start = view.coordsAtPos(from)
  const end = view.coordsAtPos(to)
  const left = Math.min(start.left, end.left)
  return { left, top: start.top, width: Math.max(1, Math.abs(end.right - start.left)), height: Math.max(1, start.bottom - start.top) }
}

export function FormatBar({ engine, onLink, onComment }: Props) {
  const t = useT()
  const state = useSyncExternalStore(engine.subscribe, engine.getToolbar, engine.getToolbar)
  const rect = state.hasSelection ? selectionRect(engine) : null
  const mark = (name: string) => () => void engine.exec(toggle(name))
  return (
    <FloatingToolbar open={rect !== null && !state.inTable} rect={rect} label={t('rt.format.label')}>
      <ToolbarButton icon={<OfficeIcon name="format_bold" />} label={t('rt.bold')} shortcut="Ctrl+B" pressed={state.bold} onMouseDown={(event) => event.preventDefault()} onClick={mark('bold')} />
      <ToolbarButton icon={<OfficeIcon name="format_italic" />} label={t('rt.italic')} shortcut="Ctrl+I" pressed={state.italic} onMouseDown={(event) => event.preventDefault()} onClick={mark('italic')} />
      <ToolbarButton icon={<OfficeIcon name="format_underlined" />} label={t('rt.underline')} shortcut="Ctrl+U" pressed={state.underline} onMouseDown={(event) => event.preventDefault()} onClick={mark('underline')} />
      <ToolbarButton icon={<OfficeIcon name="strikethrough_s" />} label={t('rt.strike')} pressed={state.strike} onMouseDown={(event) => event.preventDefault()} onClick={mark('strike')} />
      <ToolbarButton icon={<OfficeIcon name="link" />} label={t('rt.link')} shortcut="Ctrl+K" pressed={state.link !== null} onMouseDown={(event) => event.preventDefault()} onClick={onLink} />
      {state.link ? <ToolbarButton icon={<OfficeIcon name="close" />} label={t('rt.unlink')} onMouseDown={(event) => event.preventDefault()} onClick={() => void engine.exec(setLink(null))} /> : null}
      <ToolbarButton icon={<OfficeIcon name="format_clear" />} label={t('rt.clear')} onMouseDown={(event) => event.preventDefault()} onClick={() => void engine.exec(clearFormatting)} />
      {onComment ? <ToolbarButton icon={<OfficeIcon name="add_comment" />} label={t('rt.comment')} onMouseDown={(event) => event.preventDefault()} onClick={onComment} /> : null}
    </FloatingToolbar>
  )
}
