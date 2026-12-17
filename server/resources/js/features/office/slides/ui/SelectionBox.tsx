import type { PointerEvent } from 'react'
import type { Rect } from '../model'
import { HANDLES, type Handle } from '../edit/gestures'

type Props = { rect: Rect; unit: number; rotation: number; writable: boolean; line: boolean; onResize: (event: PointerEvent, handle: Handle) => void; onRotate: (event: PointerEvent) => void }

const CURSORS: Record<Handle, string> = { nw: 'cursor-nwse-resize', se: 'cursor-nwse-resize', ne: 'cursor-nesw-resize', sw: 'cursor-nesw-resize', n: 'cursor-ns-resize', s: 'cursor-ns-resize', e: 'cursor-ew-resize', w: 'cursor-ew-resize' }
const SIZE = 8

function position(handle: Handle, width: number, height: number): { left: number; top: number } {
  const x = handle.includes('w') ? 0 : handle.includes('e') ? width : width / 2
  const y = handle.includes('n') ? 0 : handle.includes('s') ? height : height / 2
  return { left: x - SIZE / 2, top: y - SIZE / 2 }
}

export function SelectionBox({ rect, unit, rotation, writable, line, onResize, onRotate }: Props) {
  const width = rect.cx * unit
  const height = rect.cy * unit
  const handles = line ? (['w', 'e'] as const) : HANDLES
  return (
    <div className="pointer-events-none absolute border border-primary" style={{ left: rect.x * unit, top: rect.y * unit, width, height, transform: rotation ? `rotate(${rotation}deg)` : undefined }} data-selection="">
      {writable
        ? handles.map((handle) => (
            <span key={handle} data-handle={handle} onPointerDown={(event) => onResize(event, handle)} className={`pointer-events-auto absolute rounded-xs border border-primary bg-background ${CURSORS[handle]}`} style={{ width: SIZE, height: SIZE, ...position(handle, width, height) }} />
          ))
        : null}
      {writable && !line ? (
        <>
          <span className="absolute bg-primary" style={{ left: width / 2, top: -20, width: 1, height: 20 }} />
          <span data-handle="rotate" onPointerDown={onRotate} className="pointer-events-auto absolute cursor-grab rounded-full border border-primary bg-background" style={{ width: SIZE + 2, height: SIZE + 2, left: width / 2 - (SIZE + 2) / 2, top: -20 - (SIZE + 2) / 2 }} />
        </>
      ) : null}
    </div>
  )
}
