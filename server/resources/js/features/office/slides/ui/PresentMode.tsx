import { useRef, useState, type KeyboardEvent } from 'react'
import { useT } from '@/i18n'
import { FullscreenDialog } from '@/ui/FullscreenDialog'
import { useElementSize } from '@/ui/hooks/useElementSize'
import { useFullscreen } from '@/ui/hooks/useFullscreen'
import type { SlidesModel } from '../model'
import { SlideView } from '../render/SlideView'
import { useSwipe } from './useSwipe'

type Props = { model: SlidesModel; start: number; mediaUrl: (part: string) => string; onClose: () => void }

const NEXT = new Set(['ArrowRight', 'ArrowDown', ' ', 'PageDown', 'Enter'])
const PREVIOUS = new Set(['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'])

export function nextIndex(key: string, index: number, count: number): number | null {
  if (NEXT.has(key)) return Math.min(count - 1, index + 1)
  if (PREVIOUS.has(key)) return Math.max(0, index - 1)
  if (key === 'Home') return 0
  if (key === 'End') return count - 1
  return null
}

export function PresentMode({ model, start, mediaUrl, onClose }: Props) {
  const t = useT()
  const slides = model.slides.filter((slide) => !slide.hidden)
  const startIndex = Math.max(0, slides.findIndex((slide) => slide.id === model.slides[start]?.id))
  const [picked, setPicked] = useState<number | null>(null)
  const index = Math.min(picked ?? startIndex, slides.length - 1)
  const holder = useRef<HTMLDivElement>(null)
  const box = useElementSize(holder)
  useFullscreen(holder)
  const go = (next: number) => setPicked(Math.max(0, Math.min(slides.length - 1, next)))
  const swipe = useSwipe(() => go(index + 1), () => go(index - 1))
  const slide = slides[index]
  const width = Math.floor(Math.min(box.width, (box.height * model.size.cx) / model.size.cy))
  const onKeyDown = (event: KeyboardEvent) => {
    const next = nextIndex(event.key, index, slides.length)
    if (next === null) return
    event.preventDefault()
    setPicked(next)
  }
  if (!slide) return null
  return (
    <FullscreenDialog label={t('slides.present')} onClose={onClose} onKeyDown={onKeyDown}>
      <div ref={holder} className="relative flex min-h-0 flex-1 cursor-pointer items-center justify-center" onClick={() => go(index + 1)} {...swipe}>
        {width > 0 ? <SlideView model={model} slide={slide} width={width} mediaUrl={mediaUrl} /> : null}
        <span className="absolute right-4 bottom-3 rounded-sm bg-black/60 px-2 py-1 text-xs text-white" aria-live="polite">
          {t('slides.counter', { current: index + 1, total: slides.length })}
        </span>
      </div>
    </FullscreenDialog>
  )
}
