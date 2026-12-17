import { useRef, useSyncExternalStore, type PointerEvent } from 'react'
import { cn } from '@/ui/shadcn/utils'
import type { EngineSession } from './engine/session'
import { useVisiblePages } from '@/ui/hooks/useVisiblePages'
import { PageCanvas, PX_PER_PT } from './PageCanvas'
import { useEditorInput } from './useEditorInput'

type Props = { session: EngineSession; zoom: number; readOnly: boolean; label: string }

function pointOnPage(event: PointerEvent, css: number): { page: number; x: number; y: number } | null {
  const stage = event.target instanceof Element ? event.target.closest('[data-page-frame]') : null
  if (!stage) return null
  const box = stage.getBoundingClientRect()
  return { page: Number(stage.getAttribute('data-page-frame')), x: (event.clientX - box.left) / css, y: (event.clientY - box.top) / css }
}

export function EditorHost({ session, zoom, readOnly, label }: Props) {
  const view = useSyncExternalStore(session.subscribe, session.view)
  const state = useSyncExternalStore(session.subscribe, session.state)
  const input = useEditorInput(session, readOnly)
  const area = useRef<HTMLTextAreaElement>(null)
  const dragging = useRef(false)
  const [visible, observe] = useVisiblePages(view.pages.length)
  const css = PX_PER_PT * zoom

  const press = (event: PointerEvent) => {
    const at = pointOnPage(event, css)
    area.current?.focus()
    if (!at) return
    dragging.current = true
    event.currentTarget.setPointerCapture(event.pointerId)
    session.run('caret.set', { page: at.page, x: at.x, y: at.y, extend: event.shiftKey })
  }
  const move = (event: PointerEvent) => {
    const at = dragging.current ? pointOnPage(event, css) : null
    if (at) session.run('caret.set', { page: at.page, x: at.x, y: at.y, extend: true })
  }

  return (
    <div
      className="relative flex min-h-0 flex-1 flex-col items-center gap-4 overflow-auto bg-muted/40 p-4"
      onMouseDown={(event) => {
        event.preventDefault()
        area.current?.focus()
      }}
      onPointerDown={press}
      onPointerMove={move}
      onPointerUp={() => (dragging.current = false)}
      data-testid="engine-pages"
    >
      <textarea
        ref={area}
        {...input}
        aria-label={label}
        readOnly={readOnly}
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        className="pointer-events-none fixed top-0 left-0 size-px resize-none opacity-0"
      />
      {view.pages.map((page, index) => (
        <div
          key={index}
          ref={(node) => observe(node, index)}
          className="relative shrink-0 bg-white shadow-sm ring-1 ring-border"
          style={{ width: page.w * css, height: page.h * css }}
        >
          <PageCanvas session={session} index={index} page={page} zoom={zoom} revision={state.revision} visible={visible.has(index)} />
          {view.selection.filter((box) => box.page === index).map((box, n) => (
            <div key={n} className="pointer-events-none absolute bg-primary/25" style={{ left: box.x * css, top: box.y * css, width: box.w * css, height: box.h * css }} />
          ))}
          {view.caret?.page === index ? (
            <div
              data-testid="engine-caret"
              className={cn('pointer-events-none absolute bg-foreground', readOnly && 'hidden')}
              style={{ left: view.caret.x * css, top: view.caret.top * css, height: view.caret.height * css, width: Math.max(1, view.caret.width * css) }}
            />
          ) : null}
        </div>
      ))}
    </div>
  )
}
