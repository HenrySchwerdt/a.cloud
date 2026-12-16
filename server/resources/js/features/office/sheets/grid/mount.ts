import { frame } from '@/ui/timers'
import type { SheetStore } from '../engine/SheetStore'
import { layoutOf } from './geometry'
import { paintGrid } from './paint'
import { GridPointer } from './pointer'
import { mountReveal } from './reveal'

const MARCH_SPEED = 0.02

export function mountPainter(canvas: HTMLCanvasElement, store: SheetStore): () => void {
  const context = canvas.getContext('2d')
  if (!context) return () => undefined
  let pending = false
  let cancel: (() => void) | null = null
  let announced = ''
  const run = (time: number) => {
    pending = false
    const { width, height } = store.state.viewport
    const dpr = devicePixelRatio || 1
    const pixelWidth = Math.max(1, Math.round(width * dpr))
    const pixelHeight = Math.max(1, Math.round(height * dpr))
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth
      canvas.height = pixelHeight
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
    }
    paintGrid(context, store, dpr, time * MARCH_SPEED)
    announceWindow(store)
    if (store.state.marching) schedule()
  }
  const announceWindow = (target: SheetStore) => {
    const data = target.state.data.get(target.state.activeId)
    if (!data) return
    const layout = layoutOf(target.state, data)
    const rows = layout.rows[layout.rows.length - 1]
    const cols = layout.cols[0]
    const lastCols = layout.cols[layout.cols.length - 1]
    if (!rows || !cols || !lastCols) return
    const key = `${target.state.activeId}:${rows.first}:${rows.last}:${lastCols.last}`
    if (key === announced) return
    announced = key
    target.announceWindow(Math.max(0, rows.first - 20), rows.last + 20, 0, lastCols.last + 5)
  }
  const schedule = () => {
    if (pending) return
    pending = true
    cancel = frame(run)
  }
  const unsubscribe = store.subscribePaint(schedule)
  schedule()
  return () => {
    unsubscribe()
    cancel?.()
  }
}

export function observeViewport(element: HTMLElement, store: SheetStore): () => void {
  const apply = () => store.setViewport(element.clientWidth, element.clientHeight)
  const observer = new ResizeObserver(apply)
  observer.observe(element)
  apply()
  return () => observer.disconnect()
}

const pointers = new WeakMap<SheetStore, GridPointer>()
const canvasRefs = new WeakMap<SheetStore, (canvas: HTMLCanvasElement | null) => (() => void) | undefined>()
const scrollerRefs = new WeakMap<SheetStore, (scroller: HTMLElement | null) => (() => void) | undefined>()

export function pointerOf(store: SheetStore): GridPointer | undefined {
  return pointers.get(store)
}

export function canvasRef(store: SheetStore) {
  const known = canvasRefs.get(store)
  if (known) return known
  const created = (canvas: HTMLCanvasElement | null) => (canvas ? mountPainter(canvas, store) : undefined)
  canvasRefs.set(store, created)
  return created
}

export function scrollerRef(store: SheetStore) {
  const known = scrollerRefs.get(store)
  if (known) return known
  const created = (scroller: HTMLElement | null) => {
    if (!scroller) return undefined
    pointers.set(store, new GridPointer(store, scroller, () => store.focusGrid()))
    const stops = [observeViewport(scroller, store), mountReveal(scroller, store)]
    return () => stops.forEach((stop) => stop())
  }
  scrollerRefs.set(store, created)
  return created
}
