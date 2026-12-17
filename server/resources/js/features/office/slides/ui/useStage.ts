import { useRef, type RefObject } from 'react'
import { useElementSize } from '@/ui/hooks/useElementSize'

export function useStageWidth(aspect: number, zoom: number, padding: number): { ref: RefObject<HTMLDivElement | null>; width: number } {
  const ref = useRef<HTMLDivElement>(null)
  const size = useElementSize(ref)
  const available = size.width === 0 ? { width: 960, height: 540 } : size
  const fit = Math.max(160, Math.min(available.width - padding * 2, (available.height - padding * 2) * aspect))
  return { ref, width: Math.round(fit * zoom) }
}
