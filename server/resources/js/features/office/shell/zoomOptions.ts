import type { ToolOption } from './types'

export const ZOOM_LEVELS = [0.5, 0.75, 0.9, 1, 1.25, 1.5, 2] as const

export function zoomOptions(current: number, onZoom: (zoom: number) => void): ToolOption[] {
  return ZOOM_LEVELS.map((zoom) => ({ id: `zoom-${zoom}`, label: `${Math.round(zoom * 100)}%`, selected: zoom === current ? true : undefined, onSelect: () => onZoom(zoom) }))
}

export const zoomLabel = (zoom: number): string => `${Math.round(zoom * 100)}%`
