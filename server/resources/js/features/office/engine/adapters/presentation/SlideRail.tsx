import { useState, useSyncExternalStore } from 'react'
import { CopyIcon, EyeOffIcon, PlusIcon, Trash2Icon } from 'lucide-react'
import { useT } from '@/i18n'
import { Button } from '@/ui/Button'
import { ToolbarButton } from '@/ui/kit'
import { ContextMenu, type MenuEntry } from '@/ui/Menu'
import { cn } from '@/ui/shadcn/utils'
import type { AdapterContext } from '@/ui/editor/adapter'
import { runCommand } from '@/ui/editor/model/run'
import { SlideImage } from './SlideImage'
import { thumbScale } from './model'
import { EMPTY_DECK } from './empty'
import type { DeckView } from './types'

const WIDTH = 168

export function SlideRail({ session, readOnly }: AdapterContext) {
  const t = useT()
  const tick = useSyncExternalStore(session.subscribe, session.getTick, session.getTick)
  const view = (session.window<DeckView>({}, tick) ?? EMPTY_DECK)
  const scale = thumbScale(WIDTH, view.slideSize)
  const [dragFrom, setDragFrom] = useState<number | null>(null)
  const run = (id: string, params: Record<string, unknown> = {}) => runCommand(session, id, params)
  const entries = (index: number): MenuEntry[] => [
    { id: 'new', label: t('office.deck.newSlide'), icon: PlusIcon, disabled: readOnly, onSelect: () => run('slide.new') },
    { id: 'duplicate', label: t('office.deck.duplicateSlide'), icon: CopyIcon, disabled: readOnly, onSelect: () => run('slide.duplicate', { index }) },
    { id: 'hide', label: view.slides[index]?.hidden ? t('office.deck.showSlide') : t('office.deck.hideSlide'), icon: EyeOffIcon, disabled: readOnly, onSelect: () => run('slide.hide', { index }) },
    { kind: 'separator', id: 'sep' },
    { id: 'delete', label: t('office.deck.deleteSlide'), icon: Trash2Icon, danger: true, disabled: readOnly || view.slides.length < 2, onSelect: () => run('slide.delete', { index }) },
  ]
  const drop = (to: number) => {
    if (dragFrom !== null && dragFrom !== to && !readOnly) run('slide.move', { from: dragFrom, to })
    setDragFrom(null)
  }
  return (
    <nav aria-label={t('office.deck.slides')} data-testid="slide-rail" className="flex w-full shrink-0 flex-col md:w-52 border-r border-border bg-sidebar">
      <div className="flex h-dense items-center gap-1 border-b border-border px-2">
        <ToolbarButton label={t('office.deck.newSlide')} icon={<PlusIcon className="size-4" />} disabled={readOnly} onClick={() => run('slide.new')} />
        <ToolbarButton label={t('office.deck.duplicateSlide')} icon={<CopyIcon className="size-4" />} disabled={readOnly} onClick={() => run('slide.duplicate')} />
        <ToolbarButton label={t('office.deck.deleteSlide')} icon={<Trash2Icon className="size-4" />} disabled={readOnly || view.slides.length < 2} onClick={() => run('slide.delete')} />
      </div>
      <ol className="min-h-0 flex-1 list-none space-y-2 overflow-y-auto p-2">
        {view.slides.map((slide, index) => (
          <li key={slide.id} data-testid={`slide-item-${index}`} draggable={!readOnly} onDragStart={() => setDragFrom(index)} onDragOver={(event) => event.preventDefault()} onDrop={() => drop(index)} onDragEnd={() => setDragFrom(null)}>
            <ContextMenu entries={entries(index)} onOpen={() => run('slide.go', { index })}>
              <Button
                variant="quiet"
                data-testid={`slide-thumb-${index}`}
                aria-current={index === view.current}
                aria-label={t('office.deck.slideN', { n: index + 1 })}
                className={cn('h-auto! w-full items-start justify-start gap-2 p-1', index === view.current && 'bg-selected')}
                onClick={() => run('slide.go', { index })}
              >
                <span className="w-4 shrink-0 pt-1 text-xs text-muted-foreground">{index + 1}</span>
                <span className={cn('overflow-hidden rounded-sm border bg-background', index === view.current ? 'border-primary' : 'border-border', slide.hidden && 'opacity-50')}>
                  <SlideImage session={session} page={index} scale={scale} slide={view.slideSize} revision={view.revision} />
                </span>
              </Button>
            </ContextMenu>
          </li>
        ))}
      </ol>
    </nav>
  )
}
