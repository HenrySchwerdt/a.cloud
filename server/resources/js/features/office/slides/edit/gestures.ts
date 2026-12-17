import type { Rect } from '../model'

export type Handle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w'
export const HANDLES: readonly Handle[] = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w']

export const GRID_EMU = 114300
const MIN_EMU = 91440

export type Guides = { xs: number[]; ys: number[] }

export function lines(rects: readonly Rect[], slide: { cx: number; cy: number }): Guides {
  const xs = [0, slide.cx / 2, slide.cx]
  const ys = [0, slide.cy / 2, slide.cy]
  for (const rect of rects) {
    xs.push(rect.x, rect.x + rect.cx / 2, rect.x + rect.cx)
    ys.push(rect.y, rect.y + rect.cy / 2, rect.y + rect.cy)
  }
  return { xs, ys }
}

function nearest(values: readonly number[], candidates: readonly number[], threshold: number): { delta: number; line: number } | null {
  let best: { delta: number; line: number } | null = null
  for (const value of values) {
    for (const line of candidates) {
      const delta = line - value
      if (Math.abs(delta) <= threshold && (best === null || Math.abs(delta) < Math.abs(best.delta))) best = { delta, line }
    }
  }
  return best
}

export type Snapped = { rect: Rect; shown: { x: number | null; y: number | null } }

export function snapMove(rect: Rect, dx: number, dy: number, guides: Guides, threshold: number, grid: boolean): Snapped {
  let x = rect.x + dx
  let y = rect.y + dy
  const gx = nearest([x, x + rect.cx / 2, x + rect.cx], guides.xs, threshold)
  const gy = nearest([y, y + rect.cy / 2, y + rect.cy], guides.ys, threshold)
  if (gx) x += gx.delta
  else if (grid) x = Math.round(x / GRID_EMU) * GRID_EMU
  if (gy) y += gy.delta
  else if (grid) y = Math.round(y / GRID_EMU) * GRID_EMU
  return { rect: { ...rect, x: Math.round(x), y: Math.round(y) }, shown: { x: gx?.line ?? null, y: gy?.line ?? null } }
}

export function resize(rect: Rect, handle: Handle, dx: number, dy: number, keepRatio: boolean): Rect {
  let { x, y, cx, cy } = rect
  if (handle.includes('e')) cx += dx
  if (handle.includes('w')) { x += dx; cx -= dx }
  if (handle.includes('s')) cy += dy
  if (handle.includes('n')) { y += dy; cy -= dy }
  if (keepRatio && handle.length === 2) {
    const ratio = rect.cx / rect.cy
    const nextCy = Math.max(MIN_EMU, cx / ratio)
    if (handle.includes('n')) y -= nextCy - cy
    cy = nextCy
  }
  if (cx < MIN_EMU) { if (handle.includes('w')) x -= MIN_EMU - cx; cx = MIN_EMU }
  if (cy < MIN_EMU) { if (handle.includes('n')) y -= MIN_EMU - cy; cy = MIN_EMU }
  return { x: Math.round(x), y: Math.round(y), cx: Math.round(cx), cy: Math.round(cy) }
}

export function angleOf(center: { x: number; y: number }, point: { x: number; y: number }, snap: boolean): number {
  const raw = (Math.atan2(point.y - center.y, point.x - center.x) * 180) / Math.PI + 90
  const degrees = ((raw % 360) + 360) % 360
  return snap ? (Math.round(degrees / 15) * 15) % 360 : Math.round(degrees * 10) / 10
}

export function union(rects: readonly Rect[]): Rect | null {
  if (rects.length === 0) return null
  const x = Math.min(...rects.map((rect) => rect.x))
  const y = Math.min(...rects.map((rect) => rect.y))
  const right = Math.max(...rects.map((rect) => rect.x + rect.cx))
  const bottom = Math.max(...rects.map((rect) => rect.y + rect.cy))
  return { x, y, cx: right - x, cy: bottom - y }
}
