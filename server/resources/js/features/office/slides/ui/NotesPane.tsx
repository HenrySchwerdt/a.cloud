import { useRef, type KeyboardEvent, type PointerEvent } from 'react'
import { useT } from '@/i18n'
import { useStoredNumber } from '@/ui/hooks/useStoredNumber'
import { InlineInput } from '@/ui/kit'
import { changeNotes } from '../engine/actions'
import { slideOf } from '../model'
import type { SlidesStore } from '../engine/SlidesStore'
import { plainText } from '../ops/textBody'
import { useSlides } from './useSlides'

const KEY = 'acloud.slides.notesHeight'
const MIN = 48
const MAX = 400
const STEP = 16

export function NotesPane({ store }: { store: SlidesStore }) {
  const t = useT()
  const { writable, model, currentId } = useSlides(store, (state) => state)
  const [height, apply] = useStoredNumber(KEY, 80, MIN, MAX)
  const drag = useRef<{ y: number; height: number } | null>(null)
  const slide = slideOf(model, currentId)
  if (!slide) return null
  const saved = slide.notes ? plainText(slide.notes) : ''
  const onPointerDown = (event: PointerEvent) => {
    drag.current = { y: event.clientY, height }
    event.currentTarget.setPointerCapture(event.pointerId)
  }
  const onPointerMove = (event: PointerEvent) => {
    if (drag.current) apply(drag.current.height - (event.clientY - drag.current.y))
  }
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
    event.preventDefault()
    apply(height + (event.key === 'ArrowUp' ? STEP : -STEP))
  }
  return (
    <section aria-label={t('slides.notes')} className="relative flex-none border-t border-border bg-background px-4 py-2 max-md:hidden print:hidden" style={{ height }}>
      <div
        role="separator"
        aria-orientation="horizontal"
        aria-label={t('slides.notes.resize')}
        aria-valuenow={height}
        aria-valuemin={MIN}
        aria-valuemax={MAX}
        tabIndex={0}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={() => { drag.current = null }}
        onKeyDown={onKeyDown}
        className="absolute inset-x-0 -top-1 z-1 h-2 cursor-row-resize touch-none outline-none hover:bg-primary/30 focus-visible:bg-primary/40"
      />
      <InlineInput key={`${slide.id}:${saved}`} multiline variant="plain" label={t('slides.notes')} defaultValue={saved} readOnly={!writable} placeholder={t('slides.notes.placeholder')} height={height - 16} width="100%" onBlur={(event) => { if (event.currentTarget instanceof HTMLTextAreaElement && event.currentTarget.value !== saved) changeNotes(store, event.currentTarget.value) }} />
    </section>
  )
}
