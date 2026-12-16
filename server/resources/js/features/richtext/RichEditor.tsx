import { useState, useSyncExternalStore } from 'react'
import { LinkDialog, TableControls, setLink } from '@/features/office'
import { cn } from '@/ui/shadcn/utils'
import { FormatBar } from './FormatBar'
import { StatusDialog } from './StatusDialog'
import { Toolbar } from './Toolbar'
import { TriggerMenus } from './TriggerMenus'
import { insertStatus, typeText } from './blocks'
import type { RichEngine } from './engine'
import type { SlashActions } from './slash'
import styles from './richtext.module.css'

type Props = {
  rich: RichEngine
  editable: boolean
  compact?: boolean
  mentions?: boolean
  onComment?: (quote: string, blockId: string | null) => void
}

type Dialog = 'link' | 'status' | null

export function RichEditor({ rich, editable, compact = false, mentions = true, onComment }: Props) {
  const { engine, triggers } = rich
  const [dialog, setDialog] = useState<Dialog>(null)
  const state = useSyncExternalStore(engine.subscribe, engine.getToolbar, engine.getToolbar)
  const actions: SlashActions = { status: () => setDialog('status'), mention: () => void engine.exec(typeText('@')), page: () => void engine.exec(typeText('[[')) }
  const comment = () => {
    const view = engine.getView()
    if (!view || !onComment) return
    const { from, to, $from } = view.state.selection
    const id = $from.parent.attrs.id
    onComment(view.state.doc.textBetween(from, to, ' '), typeof id === 'string' ? id : null)
  }
  return (
    <div className={`${styles.root} ${compact ? styles.compact : ''}`}>
      {editable ? (
        <div className={cn('sticky z-10 mb-3 border-b border-border bg-background py-1', compact ? 'top-0' : 'top-toolbar')}>
          <Toolbar engine={engine} actions={actions} compact={compact} onLink={() => setDialog('link')} />
        </div>
      ) : null}
      <div className="relative">
        <div ref={(element: HTMLElement | null) => engine.attach(element)} />
        {editable ? <TableControls engine={engine} zoom={1} /> : null}
      </div>
      {editable ? <FormatBar engine={engine} onLink={() => setDialog('link')} onComment={onComment ? comment : undefined} /> : null}
      {!editable && onComment ? <FormatBar engine={engine} onLink={() => undefined} onComment={comment} /> : null}
      {editable ? <TriggerMenus engine={engine} store={triggers} actions={actions} mentions={mentions} /> : null}
      {dialog === 'link' ? (
        <LinkDialog
          initial={state.link ?? ''}
          canRemove={state.link !== null}
          onApply={(href) => {
            engine.exec(setLink(href))
            setDialog(null)
          }}
          onRemove={() => {
            engine.exec(setLink(null))
            setDialog(null)
          }}
          onClose={() => setDialog(null)}
        />
      ) : null}
      {dialog === 'status' ? (
        <StatusDialog
          onApply={(text, color) => {
            engine.exec(insertStatus(text, color, null))
            setDialog(null)
          }}
          onClose={() => setDialog(null)}
        />
      ) : null}
    </div>
  )
}
