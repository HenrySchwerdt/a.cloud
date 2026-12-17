import { useState, type KeyboardEvent } from 'react'
import { useT } from '@/i18n'
import { cn } from '@/ui/shadcn/utils'
import { deleteCurrent, moveCurrent, selectSlide } from '../engine/actions'
import { toggleSorter } from '../engine/arrangeActions'
import type { SlidesStore } from '../engine/SlidesStore'
import { SlideView } from '../render/SlideView'
import { useSlides } from './useSlides'

const THUMB = 240

export function SlideSorter({ store, mediaUrl }: { store: SlidesStore; mediaUrl: (part: string) => string }) {
  const t = useT()
  const { model, currentId, writable } = useSlides(store, (state) => state)
  const [dragging, setDragging] = useState<string | null>(null)
  const [over, setOver] = useState<number | null>(null)
  const open = (id: string) => {
    selectSlide(store, id)
    toggleSorter(store)
  }
  const onKey = (event: KeyboardEvent, id: string, index: number) => {
    if (event.key === 'Enter') return open(id)
    if (event.key === 'Delete' && writable) return deleteCurrent(store, id)
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
    const next = model.slides[index + step]
    if (step !== 0 && next) {
      selectSlide(store, next.id)
      event.preventDefault()
    }
  }
  return (
    <ol aria-label={t('slides.sorter')} className="scroll-thin grid list-none min-h-0 flex-1 content-start gap-4 overflow-y-auto bg-muted p-6" style={{ gridTemplateColumns: `repeat(auto-fill, ${THUMB}px)` }}>
      {model.slides.map((slide, index) => (
        <li key={slide.id} onDragOver={(event) => { if (dragging) { event.preventDefault(); setOver(index) } }} onDrop={(event) => { event.preventDefault(); if (dragging) moveCurrent(store, dragging, index); setDragging(null); setOver(null) }}>
          <div
            role="button"
            tabIndex={0}
            draggable={writable}
            aria-label={t('slides.sorter.open', { number: index + 1 })}
            aria-current={slide.id === currentId}
            onClick={() => selectSlide(store, slide.id)}
            onDoubleClick={() => open(slide.id)}
            onKeyDown={(event) => onKey(event, slide.id, index)}
            onDragStart={() => setDragging(slide.id)}
            onDragEnd={() => { setDragging(null); setOver(null) }}
            className={cn('block cursor-pointer overflow-hidden rounded-md border border-border outline-none focus-visible:ring-2 focus-visible:ring-ring/40', slide.id === currentId && 'border-primary ring-1 ring-primary', over === index && dragging !== slide.id && 'border-primary', slide.hidden && 'opacity-50')}
          >
            <span className="pointer-events-none block"><SlideView model={model} slide={slide} width={THUMB} mediaUrl={mediaUrl} /></span>
          </div>
          <p className="pt-1 text-center text-xs text-muted-foreground">{index + 1}</p>
        </li>
      ))}
    </ol>
  )
}
