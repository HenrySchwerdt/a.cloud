import { useEffect, useRef, type RefObject } from 'react'
import type { EngineSession } from '@/ui/editor/engine/session'

export function devicePixelRatio(): number {
  return window.devicePixelRatio || 1
}

export function usePageRaster(session: EngineSession, index: number, size: { w: number; h: number }, scale: number, revision: number, visible: boolean): RefObject<HTMLCanvasElement | null> {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const target = canvas.current
    if (!target || !visible) return
    const raster = session.tile({ page: index, x: 0, y: 0, w: size.w, h: size.h, scale })
    target.width = raster.width
    target.height = raster.height
    target.getContext('2d')?.putImageData(new ImageData(raster.rgba, raster.width, raster.height), 0, 0)
  }, [session, index, size.w, size.h, scale, revision, visible])
  return canvas
}
