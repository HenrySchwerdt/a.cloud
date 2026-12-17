import { useRef, useSyncExternalStore, type PointerEvent } from 'react'
import type { Shape } from '@/types/api'
import { TextEditor } from '../edit/TextEditor'
import { commitText, stopEditing } from '../engine/actions'
import type { SlidesStore } from '../engine/SlidesStore'
import { boxOf, rotationOf } from '../geometry'
import { layoutOf, shapeOf, slideOf, type SlidesModel } from '../model'
import { hexOf } from '../render/style'
import { SlideView } from '../render/SlideView'
import { frameOf } from '../geometry'
import { useGestures } from '../edit/useGestures'
import { SelectionBox } from './SelectionBox'
import { useStageWidth } from './useStage'
import { useSlides } from './useSlides'

type Props = { store: SlidesStore; mediaUrl: (part: string) => string; zoom: number }

export function Canvas({ store, mediaUrl, zoom }: Props) {
  const { model, currentId, selection, editing, writable } = useSlides(store, (state) => state)
  useSyncExternalStore(store.subscribe, () => store.getState().tick)
  const slide = slideOf(model, currentId)
  const { ref, width } = useStageWidth(model.size.cx / model.size.cy, zoom, 24)
  const stage = useRef<HTMLDivElement>(null)
  const unit = width / model.size.cx
  const gestures = useGestures(store, unit, stage)
  if (!slide) return null
  const layout = layoutOf(model, slide.layoutId)
  const editShape = editing ? shapeOf(slide, editing) : undefined
  const pointerDown = (event: PointerEvent) => {
    const id = shapeIdAt(event.target)
    const shape = id ? shapeOf(slide, id) : undefined
    if (editing && id === editing) return
    if (shape) gestures.beginMove(event, shape)
    else if (!isHandle(event.target)) gestures.background(event)
  }
  return (
    <div ref={ref} className="flex min-h-0 flex-1 items-center justify-center overflow-auto bg-muted p-6">
      <div ref={stage} className="relative shrink-0 border border-border shadow-sm" style={{ width, touchAction: 'none' }} onPointerDown={pointerDown} onPointerMove={gestures.move} onPointerUp={gestures.end} onPointerCancel={gestures.end}
        onDoubleClick={(event) => { const id = shapeIdAt(event.target) ?? selection[0]; if (id) gestures.edit(id) }}>
        <SlideView model={model} slide={slide} width={width} mediaUrl={mediaUrl} hideTextOf={editing}>
          {selection.map((id) => {
            const shape = shapeOf(slide, id)
            const box = shape ? boxOf(shape, layout) : null
            if (!shape || !box || id === editing) return null
            return <SelectionBox key={id} rect={box} unit={unit} rotation={rotationOf(shape)} writable={writable} line={shape.kind === 'line'} onResize={(event, handle) => gestures.beginResize(event, handle, id)} onRotate={(event) => gestures.beginRotate(event, id)} />
          })}
          {gestures.guides.x !== null ? <div className="pointer-events-none absolute inset-y-0 w-px bg-primary" style={{ left: gestures.guides.x * unit }} /> : null}
          {gestures.guides.y !== null ? <div className="pointer-events-none absolute inset-x-0 h-px bg-primary" style={{ top: gestures.guides.y * unit }} /> : null}
          {editShape?.kind === 'text' ? <EditLayer store={store} shape={editShape} layout={layout} unit={unit} model={model} /> : null}
        </SlideView>
      </div>
    </div>
  )
}

function EditLayer({ store, shape, layout, unit, model }: { store: SlidesStore; shape: Extract<Shape, { kind: 'text' }>; layout: ReturnType<typeof layoutOf>; unit: number; model: SlidesModel }) {
  const box = boxOf(shape, layout)
  if (!box) return null
  const rotation = rotationOf(shape)
  return (
    <div className="absolute" style={{ ...frameOf(box, unit), transform: rotation ? `rotate(${rotation}deg)` : undefined }}>
      <TextEditor
        shapeId={shape.id}
        body={shape.text}
        placeholder={shape.placeholder}
        layout={layout}
        scale={unit * 12700}
        theme={model.theme}
        color={hexOf(model.theme.colors.dk1 ?? '#000000')}
        onCommit={(body) => commitText(store, shape.id, body)}
        onExit={() => stopEditing(store)}
        onApi={(api) => store.set({ editor: api })}
        selectAll={store.getState().fresh === shape.id}
        onInput={() => store.set({ tick: store.getState().tick + 1 })}
      />
    </div>
  )
}

function shapeIdAt(target: EventTarget): string | null {
  return target instanceof Element ? (target.closest('[data-shape]')?.getAttribute('data-shape') ?? null) : null
}

function isHandle(target: EventTarget): boolean {
  return target instanceof Element && target.closest('[data-handle]') !== null
}
