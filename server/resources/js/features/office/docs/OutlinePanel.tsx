import { useSyncExternalStore } from 'react'
import { TextSelection } from 'prosemirror-state'
import { useT } from '@/i18n'
import { RowButton, ToolbarButton } from '@/ui/kit'
import { cn } from '@/ui/shadcn/utils'
import { OfficeIcon } from '../icons/OfficeIcon'
import type { DocsEngine } from './engine/DocsEngine'

type Props = { engine: DocsEngine; onClose: () => void }

export function OutlinePanel({ engine, onClose }: Props) {
  const t = useT()
  const entries = useSyncExternalStore(engine.subscribe, engine.getOutline, engine.getOutline)
  const go = (pos: number) => {
    const state = engine.getState()
    const view = engine.getView()
    if (!view) return
    view.dispatch(state.tr.setSelection(TextSelection.near(state.doc.resolve(pos + 1))).scrollIntoView())
    view.focus()
  }
  return (
    <nav aria-label={t('office.outline.title')} className="absolute inset-y-0 left-0 z-3 flex w-72 flex-col border-r border-border bg-background">
      <div className="flex h-toolbar items-center justify-between px-4">
        <h2 className="text-md font-semibold">{t('office.outline.title')}</h2>
        <ToolbarButton icon={<OfficeIcon name="close" size={18} />} label={t('office.outline.close')} onClick={onClose} />
      </div>
      <div className="flex-1 overflow-auto px-2 pb-4">
        {entries.length === 0 ? (
          <p className="px-2 text-sm text-muted-foreground">{t('office.outline.empty')}</p>
        ) : (
          entries.map((entry) => (
            <RowButton key={entry.pos} onClick={() => go(entry.pos)} style={{ paddingLeft: (entry.level - 1) * 12 + 8 }}>
              <span className={cn('block truncate', entry.level === 1 ? 'text-base font-medium' : 'text-sm text-muted-foreground')}>{entry.text}</span>
            </RowButton>
          ))
        )}
      </div>
    </nav>
  )
}
