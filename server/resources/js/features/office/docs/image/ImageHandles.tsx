import { useState, type PointerEvent } from 'react'
import Box from '@mui/material/Box'
import { useT } from '@/i18n'
import type { DocsEngine } from '../engine/DocsEngine'
import { PX_PER_PT } from '../schema/units'
import type { ImageLayout } from './layout'
import { setImageSize } from './imageOps'

type Side = { x: -1 | 0 | 1; y: -1 | 0 | 1; cursor: string }

const SIDES: readonly Side[] = [
  { x: -1, y: -1, cursor: 'nwse-resize' },
  { x: 0, y: -1, cursor: 'ns-resize' },
  { x: 1, y: -1, cursor: 'nesw-resize' },
  { x: 1, y: 0, cursor: 'ew-resize' },
  { x: 1, y: 1, cursor: 'nwse-resize' },
  { x: 0, y: 1, cursor: 'ns-resize' },
  { x: -1, y: 1, cursor: 'nesw-resize' },
  { x: -1, y: 0, cursor: 'ew-resize' },
]

const HANDLE = 10
const MIN_PT = 12

type Props = { engine: DocsEngine; layout: ImageLayout; zoom: number }

function resized(side: Side, start: { w: number; h: number }, dx: number, dy: number): { w: number; h: number } {
  const ratio = start.h / start.w
  const corner = side.x !== 0 && side.y !== 0
  const w = Math.max(MIN_PT, start.w + side.x * dx)
  const h = Math.max(MIN_PT, start.h + side.y * dy)
  if (corner) return { w, h: w * ratio }
  return { w: side.x === 0 ? start.w : w, h: side.y === 0 ? start.h : h }
}

export function ImageHandles({ engine, layout, zoom }: Props) {
  const t = useT()
  const [drag, setDrag] = useState<{ side: Side; x: number; y: number; w: number; h: number } | null>(null)
  const toPt = (px: number) => px / PX_PER_PT / zoom
  const onMove = (event: PointerEvent<HTMLElement>) => {
    if (!drag) return
    const next = resized(drag.side, { w: drag.w, h: drag.h }, toPt(event.clientX - drag.x), toPt(event.clientY - drag.y))
    void engine.exec(setImageSize(next.w, next.h, false))
  }
  const onEnd = (event: PointerEvent<HTMLElement>) => {
    if (!drag) return
    const next = resized(drag.side, { w: drag.w, h: drag.h }, toPt(event.clientX - drag.x), toPt(event.clientY - drag.y))
    void engine.exec(setImageSize(drag.w, drag.h, false))
    void engine.exec(setImageSize(next.w, next.h, true))
    setDrag(null)
  }
  return (
    <>
      {SIDES.map((side) => (
        <Box
          key={`${side.x}${side.y}`}
          role="separator"
          aria-label={t('office.image.resize')}
          onPointerDown={(event) => {
            event.preventDefault()
            event.currentTarget.setPointerCapture(event.pointerId)
            setDrag({ side, x: event.clientX, y: event.clientY, w: layout.widthPt, h: layout.heightPt })
          }}
          onPointerMove={onMove}
          onPointerUp={onEnd}
          onPointerCancel={() => setDrag(null)}
          sx={{
            position: 'absolute',
            left: layout.left + ((side.x + 1) / 2) * layout.width - HANDLE / 2,
            top: layout.top + ((side.y + 1) / 2) * layout.height - HANDLE / 2,
            width: HANDLE,
            height: HANDLE,
            bgcolor: '#ffffff',
            border: '2px solid #0b57d0',
            borderRadius: '2px',
            cursor: side.cursor,
            touchAction: 'none',
            zIndex: 4,
          }}
        />
      ))}
    </>
  )
}
