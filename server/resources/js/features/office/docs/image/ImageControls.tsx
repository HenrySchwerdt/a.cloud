import { useSyncExternalStore, type Dispatch } from 'react'
import type { DocsEngine } from '../engine/DocsEngine'
import type { UiAction } from '../uiState'
import { ImageBar } from './ImageBar'
import { ImageHandles } from './ImageHandles'

type Props = { engine: DocsEngine; zoom: number; dispatch: Dispatch<UiAction> }

export function ImageControls({ engine, zoom, dispatch }: Props) {
  const layout = useSyncExternalStore(engine.subscribe, engine.getImageLayout, engine.getImageLayout)
  if (!layout) return null
  return (
    <div className="pointer-events-none absolute inset-0 *:pointer-events-auto">
      <ImageHandles engine={engine} layout={layout} zoom={zoom} />
      <ImageBar engine={engine} layout={layout} dispatch={dispatch} />
    </div>
  )
}
