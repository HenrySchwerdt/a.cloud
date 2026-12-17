import type { EngineSession } from './engine/session'
import type { PageBox } from './engine/types'
import { devicePixelRatio, usePageRaster } from '@/ui/hooks/usePageRaster'

export const PX_PER_PT = 96 / 72

type Props = { session: EngineSession; index: number; page: PageBox; zoom: number; revision: number; visible: boolean }

export function PageCanvas({ session, index, page, zoom, revision, visible }: Props) {
  const canvas = usePageRaster(session, index, page, PX_PER_PT * zoom * devicePixelRatio(), revision, visible)
  return <canvas ref={canvas} data-page={index} className="block size-full" aria-hidden />
}
