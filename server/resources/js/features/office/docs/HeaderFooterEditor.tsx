import { useRef, useSyncExternalStore } from 'react'
import type { EditorView } from 'prosemirror-view'
import { AlignCenterIcon, AlignLeftIcon, AlignRightIcon, HashIcon, Trash2Icon } from 'lucide-react'
import { useT } from '@/i18n'
import { Button, IconButton } from '@/ui/Button'
import { Checkbox } from '@/ui/Fields'
import { useInitial } from '@/ui/hooks/useInitial'
import { mountEditor } from './engine/bandViews'
import { setAlign } from './commands/paragraph'
import type { DocsEngine } from './engine/DocsEngine'
import { loadHeaderNode } from './model/headerDoc'
import { serializeNode } from './model/serialize'
import type { HeaderFooter } from './wire'

type Props = { engine: DocsEngine; header: HeaderFooter; onClose: () => void }

export function HeaderFooterEditor({ engine, header, onClose }: Props) {
  const t = useT()
  const view = useRef<EditorView | null>(null)
  const node = useInitial(loadHeaderNode(engine.loaded.schema, header.doc))
  const headers = useSyncExternalStore(engine.subscribe, engine.extras.getHeaders, engine.extras.getHeaders)
  const first = headers.some((item) => item.variant === 'first')
  const kind = t(header.kind === 'header' ? 'office.hf.header' : 'office.hf.footer')
  const { mount } = useInitial({ mount: (element: HTMLDivElement | null) => mountEditor(element, node, { label: kind, onDoc: (doc) => engine.extras.setDoc(header.id, serializeNode(doc)), onClose }, view) })
  const insertPageNumber = () => {
    const field = engine.loaded.schema.nodes.field
    const editor = view.current
    if (!editor || !field) return
    editor.dispatch(editor.state.tr.replaceSelectionWith(field.create({ field: 'PAGE', text: '1' })))
    editor.focus()
  }
  const align = (value: 'left' | 'center' | 'right') => {
    const editor = view.current
    if (!editor) return
    setAlign(value)(editor.state, editor.dispatch)
    editor.focus()
  }
  return (
    <div>
      {node ? (
        <div ref={mount} className="min-h-6 rounded-sm outline outline-1 outline-primary" />
      ) : (
        <p role="alert" className="text-sm text-destructive">
          {t('office.hf.unreadable')}
        </p>
      )}
      <div role="toolbar" aria-label={t('office.hf.editing', { kind })} className={`absolute left-0 z-3 flex w-max items-center gap-1 whitespace-nowrap rounded-lg border border-border bg-popover p-1 shadow-md ${header.kind === 'header' ? 'top-full mt-2' : 'bottom-full mb-2'}`}>
        <span className="px-2 text-sm font-medium">{kind}</span>
        <IconButton small icon={AlignLeftIcon} label={t('office.cmd.alignLeft')} onClick={() => align('left')} />
        <IconButton small icon={AlignCenterIcon} label={t('office.cmd.alignCenter')} onClick={() => align('center')} />
        <IconButton small icon={AlignRightIcon} label={t('office.cmd.alignRight')} onClick={() => align('right')} />
        <IconButton small icon={HashIcon} label={t('office.hf.pageNumber')} onClick={insertPageNumber} />
        <Checkbox checked={first} label={t('office.hf.differentFirst')} onChange={(event) => engine.extras.setDifferentFirstPage(event.target.checked)} />
        <Checkbox checked={headers.some((item) => item.variant === 'even')} label={t('office.hf.differentOddEven')} onChange={(event) => engine.extras.setDifferentOddEven(event.target.checked)} />
        <IconButton small icon={Trash2Icon} label={t('office.hf.remove')} onClick={() => (engine.extras.remove(header.kind), onClose())} />
        <Button compact variant="tonal" onClick={onClose}>
          {t('office.hf.done')}
        </Button>
      </div>
    </div>
  )
}
