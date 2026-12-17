import { useRef, useState, type KeyboardEvent } from 'react'
import { useT } from '@/i18n'
import { useElementSize } from '@/ui/hooks/useElementSize'
import { useFullscreen } from '@/ui/hooks/useFullscreen'
import type { EngineSession } from '@/ui/editor/engine/session'
import { SlideImage } from './SlideImage'
import { firstShown, showKey, stepSlide } from './showModel'
import { useDeckView } from './useDeckView'

type Props = { session: EngineSession; onExit: () => void }

export function SlideShow({ session, onExit }: Props) {
  const t = useT()
  const view = useDeckView(session)
  const frame = useRef<HTMLDivElement>(null)
  const size = useElementSize(frame)
  const [at, setAt] = useState(() => firstShown(view.slides, view.current))
  useFullscreen(frame)
  const fit = Math.min(size.width / view.slideSize.w, size.height / view.slideSize.h)
  const scale = Number.isFinite(fit) && fit > 0 ? fit : 1
  const onKeyDown = (event: KeyboardEvent) => {
    const action = showKey(event.key)
    if (!action) return
    event.preventDefault()
    if (action === 'exit') onExit()
    else setAt((from) => stepSlide(view.slides, from, action === 'next' ? 1 : -1))
  }
  return (
    <div
      ref={(node) => {
        frame.current = node
        node?.focus()
      }}
      role="dialog"
      aria-modal
      aria-label={t('office.deck.present')}
      data-testid="slide-show"
      tabIndex={0}
      className="fixed inset-0 z-1400 flex items-center justify-center bg-foreground outline-none"
      onKeyDown={onKeyDown}
      onClick={() => setAt((from) => stepSlide(view.slides, from, 1))}
      onContextMenu={(event) => {
        event.preventDefault()
        setAt((from) => stepSlide(view.slides, from, -1))
      }}
    >
      <SlideImage session={session} page={at} scale={scale} slide={view.slideSize} revision={view.revision} className="bg-background" />
      <span data-testid="slide-show-position" className="sr-only">
        {t('office.deck.slideOf', { n: at + 1, total: view.slides.length })}
      </span>
    </div>
  )
}
