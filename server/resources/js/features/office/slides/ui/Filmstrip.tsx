import { useState, type KeyboardEvent } from 'react'
import { CopyIcon, EyeOffIcon, PlusIcon, Trash2Icon } from 'lucide-react'
import { useT } from '@/i18n'
import { ContextMenu, type MenuEntry } from '@/ui/Menu'
import { Button } from '@/ui/Button'
import { cn } from '@/ui/shadcn/utils'
import { deleteCurrent, duplicateCurrent, hideCurrent, insertSlideAfter, moveCurrent, selectSlide } from '../engine/actions'
import type { SlidesStore } from '../engine/SlidesStore'
import { SlideView } from '../render/SlideView'
import { useSlides } from './useSlides'

type Props = { store: SlidesStore; mediaUrl: (part: string) => string }

const THUMB = 168

export function Filmstrip({ store, mediaUrl }: Props) {
  const t = useT()
  const { model, currentId, writable } = useSlides(store, (state) => state)
  const [over, setOver] = useState<number | null>(null)
  const [dragging, setDragging] = useState<string | null>(null)
  const entriesFor = (id: string): MenuEntry[] => [
    { id: 'duplicate', label: t('slides.slide.duplicate'), icon: CopyIcon, onSelect: () => duplicateCurrent(store, id) },
    { id: 'hide', label: t('slides.slide.hide'), icon: EyeOffIcon, onSelect: () => { selectSlide(store, id); hideCurrent(store) } },
    { kind: 'separator', id: 's' },
    { id: 'delete', label: t('slides.slide.delete'), icon: Trash2Icon, danger: true, disabled: model.slides.length <= 1, onSelect: () => deleteCurrent(store, id) },
  ]
  const onKey = (event: KeyboardEvent, id: string, index: number) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      const next = model.slides[index + (event.key === 'ArrowDown' ? 1 : -1)]
      if (next) selectSlide(store, next.id)
      event.preventDefault()
    } else if ((event.key === 'Delete' || event.key === 'Backspace') && writable) {
      deleteCurrent(store, id)
      event.preventDefault()
    } else if (event.key === 'Enter' && writable) {
      insertSlideAfter(store, null)
    }
  }
  return (
    <nav aria-label={t('slides.filmstrip')} className="flex w-52 shrink-0 flex-col border-r border-border bg-background max-md:hidden">
      <ol className="scroll-thin flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-3">
        {model.slides.map((slide, index) => (
          <li key={slide.id} className="flex gap-2" onDragOver={(event) => { if (dragging) { event.preventDefault(); setOver(index) } }} onDrop={(event) => { event.preventDefault(); if (dragging) moveCurrent(store, dragging, index); setDragging(null); setOver(null) }}>
            <span className="w-4 pt-1 text-right text-xs text-muted-foreground">{index + 1}</span>
            <ContextMenu entries={entriesFor(slide.id)} disabled={!writable}>
              <div
                role="button"
                tabIndex={0}
                draggable={writable}
                aria-label={t('slides.slide.label', { number: index + 1 })}
                aria-current={slide.id === currentId}
                onClick={() => selectSlide(store, slide.id)}
                onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { selectSlide(store, slide.id); event.preventDefault() } else onKey(event, slide.id, index) }}
                onDragStart={() => setDragging(slide.id)}
                onDragEnd={() => { setDragging(null); setOver(null) }}
                className={cn('relative block cursor-pointer overflow-hidden rounded-md border border-border outline-none focus-visible:ring-2 focus-visible:ring-ring/40', slide.id === currentId && 'border-primary ring-1 ring-primary', over === index && dragging !== slide.id && 'border-primary', slide.hidden && 'opacity-50')}
              >
                <span className="pointer-events-none block">
                  <SlideView model={model} slide={slide} width={THUMB} mediaUrl={mediaUrl} />
                </span>
              </div>
            </ContextMenu>
          </li>
        ))}
      </ol>
      {writable ? (
        <div className="border-t border-border p-2">
          <Button variant="outlined" icon={PlusIcon} block onClick={() => insertSlideAfter(store, null)}>
            {t('slides.slide.add')}
          </Button>
        </div>
      ) : null}
    </nav>
  )
}
