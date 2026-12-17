import { useT } from '@/i18n'
import { SlideView } from '../render/SlideView'
import type { SlidesModel } from '../model'
import './print.css'

const PAGE_WIDTH = 1056

export function PrintDeck({ model, mediaUrl }: { model: SlidesModel; mediaUrl: (part: string) => string }) {
  const t = useT()
  return (
    <div className="print-deck hidden print:block" aria-label={t('slides.print.heading')}>
      {model.slides.filter((slide) => !slide.hidden).map((slide) => (
        <div key={slide.id} className="print-page">
          <SlideView model={model} slide={slide} width={PAGE_WIDTH} mediaUrl={mediaUrl} />
        </div>
      ))}
    </div>
  )
}
