import { useReducer, useSyncExternalStore, type ReactNode } from 'react'
import { MessageSquareTextIcon, XIcon } from 'lucide-react'
import { useT } from '@/i18n'
import { Button, IconButton } from '@/ui/Button'
import { Checkbox } from '@/ui/Fields'
import { Empty } from '@/ui/Empty'
import { AutoTextarea } from '@/ui/AutoTextarea'
import { useIsPhone } from '@/ui/hooks/useMediaQuery'
import { useScrollTick } from '@/ui/hooks/useScrollTick'
import { commentRanges } from './commands/comments'
import { addThread, deleteThread, jumpToComment, replyTo, selectionQuote } from './engine/commentOps'
import type { DocsEngine } from './engine/DocsEngine'
import { CommentThread } from './CommentThread'

type Props = { engine: DocsEngine; me: string; readOnly: boolean; composing: boolean; onComposed: () => void; onClose: () => void }

type Local = { showResolved: boolean; draft: string; origin: number; heights: Record<string, number> }

type Change = Partial<Local> | { key: string; height: number }

function reduce(known: Local, change: Change): Local {
  if ('key' in change) return known.heights[change.key] === change.height ? known : { ...known, heights: { ...known.heights, [change.key]: change.height } }
  return { ...known, ...change }
}

const GAP = 8
const GUESS = 140

type Slot = { key: string; desired: number; node: ReactNode }

function layout(slots: Slot[], heights: Record<string, number>): { tops: number[]; end: number } {
  let cursor = 0
  const tops = slots.map((slot) => {
    const top = Math.max(slot.desired, cursor)
    cursor = top + (heights[slot.key] ?? GUESS) + GAP
    return top
  })
  return { tops, end: cursor }
}

function measureOrigin(element: HTMLElement | null, phone: boolean, origin: number, set: (value: number) => void): void {
  if (!element || phone) return
  const top = element.getBoundingClientRect().top
  if (top !== origin) set(top)
}

export function CommentsPanel({ engine, me, readOnly, composing, onComposed, onClose }: Props) {
  const t = useT()
  const phone = useIsPhone()
  const comments = useSyncExternalStore(engine.subscribe, engine.extras.getComments, engine.extras.getComments)
  const activeId = useSyncExternalStore(engine.subscribe, engine.getActiveComment, engine.getActiveComment)
  const scrolled = useScrollTick(() => engine.getView()?.dom.closest('[role="region"]') ?? null)
  const state = useSyncExternalStore(engine.subscribe, engine.getState, engine.getState)
  const [local, patch] = useReducer((known: Local, change: Change) => reduce(known, change), { showResolved: false, draft: '', origin: 0, heights: {} })
  const { showResolved, draft, origin, heights } = local
  const setShowResolved = (value: boolean) => patch({ showResolved: value })
  const setDraft = (value: string) => patch({ draft: value })
  const canEdit = !readOnly
  const ranges = commentRanges(state.doc)
  const view = engine.getView()
  const anchorTop = (pos: number | undefined) => (pos === undefined || !view || phone ? 0 : Math.max(0, view.coordsAtPos(pos).top - origin + scrolled * 0))
  const roots = comments.filter((item) => !item.parent).sort((a, b) => (ranges.get(a.id)?.from ?? Infinity) - (ranges.get(b.id)?.from ?? Infinity))
  const shown = roots.filter((item) => showResolved || !item.resolved)
  const submit = () => {
    const id = addThread(engine, draft)
    if (!id) return
    setDraft('')
    onComposed()
    engine.setActiveComment(id)
  }
  const select = (id: string) => {
    engine.setActiveComment(id)
    const range = ranges.get(id)
    if (range) jumpToComment(engine, range.from)
  }
  const composer = (
    <div className="grid gap-2 rounded-md border border-primary bg-card p-3">
      <span className="truncate border-l-2 border-border pl-2 text-sm text-muted-foreground">{selectionQuote(engine)}</span>
      <div className="rounded-md border border-input">
        <AutoTextarea autoFocus value={draft} rows={2} aria-label={t('office.comments.add')} placeholder={t('office.comments.add')} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => (event.key === 'Enter' && (event.metaKey || event.ctrlKey) ? submit() : event.key === 'Escape' ? onComposed() : undefined)} />
      </div>
      <div className="flex justify-end gap-2">
        <Button compact onClick={onComposed}>
          {t('office.comments.cancel')}
        </Button>
        <Button compact variant="tonal" disabled={draft.trim() === ''} onClick={submit}>
          {t('office.comments.post')}
        </Button>
      </div>
    </div>
  )
  const slots: Slot[] = []
  if (composing && canEdit) slots.push({ key: 'compose', desired: anchorTop(state.selection.from), node: composer })
  for (const root of shown) {
    const range = ranges.get(root.id)
    slots.push({
      key: root.id,
      desired: anchorTop(range?.from),
      node: (
        <CommentThread
          root={root}
          replies={comments.filter((item) => item.parent === root.id)}
          quote={range && range.to > range.from ? state.doc.textBetween(range.from, range.to, ' ').slice(0, 120) : null}
          me={me}
          canEdit={canEdit}
          active={activeId === root.id}
          onSelect={() => select(root.id)}
          onReply={(text) => replyTo(engine, root.id, text)}
          onResolve={(resolved) => engine.extras.setResolved(root.id, resolved)}
          onDelete={() => deleteThread(engine, root.id)}
          onDeleteReply={(id) => engine.extras.removeReply(id)}
          onEdit={(id, text) => engine.extras.editComment(id, text)}
        />
      ),
    })
  }
  const { tops, end } = layout(slots, heights)
  const measure = (key: string) => (element: HTMLElement | null) => {
    if (element && heights[key] !== element.offsetHeight) patch({ key, height: element.offsetHeight })
  }
  return (
    <aside aria-label={t('office.comments.title')} className="absolute inset-y-0 right-0 z-3 flex w-full flex-col border-l border-border bg-background md:w-80">
      <div className="flex h-toolbar items-center justify-between px-4">
        <h2 className="text-md font-semibold">{t('office.comments.title')}</h2>
        <IconButton icon={XIcon} label={t('office.comments.close')} onClick={onClose} />
      </div>
      {roots.some((item) => item.resolved) ? (
        <div className="px-4 pb-2">
          <Checkbox checked={showResolved} label={t('office.comments.showResolved')} onChange={(event) => setShowResolved(event.target.checked)} />
        </div>
      ) : null}
      {!canEdit ? (
        <p role="note" className="px-4 pb-2 text-sm text-muted-foreground">
          {t('office.comments.readOnly')}
        </p>
      ) : null}
      {slots.length === 0 ? <Empty icon={MessageSquareTextIcon} title={t('office.comments.title')} body={canEdit ? t('office.comments.empty') : t('office.comments.emptyReadOnly')} /> : null}
      <div ref={(element) => measureOrigin(element, phone, origin, (value) => patch({ origin: value }))} className="relative min-h-0 flex-1 overflow-hidden px-3 md:overflow-hidden">
        {phone ? (
          <div className="grid h-full content-start gap-3 overflow-auto pb-4">
            {slots.map((slot) => (
              <div key={slot.key}>{slot.node}</div>
            ))}
          </div>
        ) : (
          <div className="relative" style={{ height: end }}>
            {slots.map((slot, index) => (
              <div key={slot.key} ref={measure(slot.key)} className="absolute inset-x-0" style={{ top: tops[index] }}>
                {slot.node}
              </div>
            ))}
          </div>
        )}
      </div>
    </aside>
  )
}
