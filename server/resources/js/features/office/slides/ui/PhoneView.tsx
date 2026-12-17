import { useRef, useState } from 'react'
import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react'
import { useT } from '@/i18n'
import { Button } from '@/ui/Button'
import { useElementSize } from '@/ui/hooks/useElementSize'
import type { SlidesModel } from '../model'
import { plainText } from '../ops/textBody'
import { SlideView } from '../render/SlideView'
import { useSwipe } from './useSwipe'

type Props = { model: SlidesModel; mediaUrl: (part: string) => string }

export function PhoneView({ model, mediaUrl }: Props) {
  const t = useT()
  const [index, setIndex] = useState(0)
  const holder = useRef<HTMLDivElement>(null)
  const size = useElementSize(holder)
  const go = (next: number) => setIndex(Math.max(0, Math.min(model.slides.length - 1, next)))
  const swipe = useSwipe(() => go(index + 1), () => go(index - 1))
  const slide = model.slides[index]
  if (!slide) return null
  const width = Math.max(0, Math.floor(size.width - 34))
  const notes = slide.notes ? plainText(slide.notes) : ''
  return (
    <div ref={holder} className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto bg-muted p-4" {...swipe}>
      <div className="mx-auto border border-border shadow-sm">{width > 0 ? <SlideView model={model} slide={slide} width={width} mediaUrl={mediaUrl} /> : null}</div>
      <div className="flex items-center justify-center gap-2">
        <Button variant="outlined" icon={ChevronLeftIcon} aria-label={t('slides.previous')} disabled={index === 0} onClick={() => go(index - 1)} />
        <span className="text-sm text-muted-foreground">{t('slides.counter', { current: index + 1, total: model.slides.length })}</span>
        <Button variant="outlined" icon={ChevronRightIcon} aria-label={t('slides.next')} disabled={index === model.slides.length - 1} onClick={() => go(index + 1)} />
      </div>
      {notes ? <p className="rounded-md border border-border bg-background p-3 text-sm whitespace-pre-wrap">{notes}</p> : null}
    </div>
  )
}
