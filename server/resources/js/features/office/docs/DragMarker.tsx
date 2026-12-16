import { useState, type KeyboardEvent, type PointerEvent } from 'react'
import { cn } from '@/ui/shadcn/utils'

export type MarkerShape = 'down' | 'up' | 'edge'

type Props = {
  axis: 'x' | 'y'
  shape: MarkerShape
  value: number
  min: number
  max: number
  label: string
  valueText: string
  onCommit: (value: number) => void
}

const SIZE = 9

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function DragMarker({ axis, shape, value, min, max, label, valueText, onCommit }: Props) {
  const [drag, setDrag] = useState<{ origin: number; start: number; live: number } | null>(null)
  const position = drag ? drag.live : value
  const horizontal = axis === 'x'
  const onDown = (event: PointerEvent<HTMLElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId)
    setDrag({ origin: horizontal ? event.clientX : event.clientY, start: value, live: value })
  }
  const onMove = (event: PointerEvent<HTMLElement>) => {
    if (!drag) return
    const delta = (horizontal ? event.clientX : event.clientY) - drag.origin
    setDrag({ ...drag, live: clamp(drag.start + delta, min, max) })
  }
  const onUp = () => {
    if (drag && drag.live !== value) onCommit(drag.live)
    setDrag(null)
  }
  const onKey = (event: KeyboardEvent<HTMLElement>) => {
    const step = event.shiftKey ? 1 : 4
    const delta = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? step : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -step : 0
    if (delta === 0) return
    event.preventDefault()
    onCommit(clamp(value + delta, min, max))
  }
  const edge = shape === 'edge'
  const along = position - (edge ? 4 : SIZE / 2)
  const geometry = horizontal
    ? { left: along, top: edge || shape === 'down' ? 0 : 8, width: edge ? 8 : SIZE, height: edge ? '100%' : 10 }
    : { top: along, left: edge || shape === 'down' ? 0 : 8, height: edge ? 8 : SIZE, width: edge ? '100%' : 10 }
  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-orientation={horizontal ? 'horizontal' : 'vertical'}
      aria-valuemin={Math.round(min)}
      aria-valuemax={Math.round(max)}
      aria-valuenow={Math.round(position)}
      aria-valuetext={valueText}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={() => setDrag(null)}
      onKeyDown={onKey}
      className={cn('absolute touch-none rounded-sm text-primary outline-none hover:opacity-80 focus-visible:ring-2 focus-visible:ring-ring', horizontal ? 'cursor-col-resize' : 'cursor-row-resize')}
      style={geometry}
    >
      {edge ? (
        <div className={cn('absolute', horizontal ? 'left-0.75 h-full w-0.5' : 'top-0.75 h-0.5 w-full', drag ? 'bg-primary' : 'bg-transparent')} />
      ) : (
        <svg width={SIZE} height={10} viewBox="0 0 9 10" aria-hidden className={horizontal ? undefined : '-rotate-90'}>
          <path d={shape === 'down' ? 'M0 0h9v4L4.5 9 0 4z' : 'M4.5 1L9 6v4H0V6z'} fill="currentColor" />
        </svg>
      )}
    </div>
  )
}
