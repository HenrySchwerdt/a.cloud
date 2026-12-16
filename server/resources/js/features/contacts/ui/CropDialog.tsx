import { useReducer, type PointerEvent } from 'react'
import Box from '@mui/material/Box'
import Slider from '@mui/material/Slider'
import { Button } from '@/ui/Button'
import { Dialog, DialogActions } from '@/ui/Dialog'
import { notifyError } from '@/ui/hooks/snackbar'
import { useContactsT } from '../messages'
import { MAX_ZOOM, clampOffset, coverScale } from '../model/crop'
import { renderCrop, type Picked } from '../model/cropImage'

const FRAME = 280

type State = { zoom: number; x: number; y: number; drag: { px: number; py: number; x: number; y: number } | null; busy: boolean }
type Action = { type: 'zoom'; zoom: number } | { type: 'down'; px: number; py: number } | { type: 'move'; px: number; py: number } | { type: 'up' } | { type: 'busy'; busy: boolean }

function reducerFor(width: number, height: number) {
  return (state: State, action: Action): State => {
    const fit = (zoom: number, x: number, y: number) => ({ zoom, ...clampOffset({ width, height, frame: FRAME, zoom, x, y }) })
    switch (action.type) {
      case 'zoom':
        return { ...state, ...fit(action.zoom, state.x, state.y) }
      case 'down':
        return { ...state, drag: { px: action.px, py: action.py, x: state.x, y: state.y } }
      case 'move':
        return state.drag ? { ...state, ...fit(state.zoom, state.drag.x + action.px - state.drag.px, state.drag.y + action.py - state.drag.py) } : state
      case 'up':
        return { ...state, drag: null }
      case 'busy':
        return { ...state, busy: action.busy }
    }
  }
}

export function CropDialog({ picked, onCancel, onDone }: { picked: Picked | null; onCancel: () => void; onDone: (dataUrl: string) => void }) {
  return picked ? <CropBody key={picked.url} picked={picked} onCancel={onCancel} onDone={onDone} /> : null
}

function CropBody({ picked, onCancel, onDone }: { picked: Picked; onCancel: () => void; onDone: (dataUrl: string) => void }) {
  const t = useContactsT()
  const [state, dispatch] = useReducer(reducerFor(picked.width, picked.height), { zoom: 1, x: 0, y: 0, drag: null, busy: false })
  const scale = coverScale(picked.width, picked.height, FRAME) * state.zoom
  const apply = async () => {
    dispatch({ type: 'busy', busy: true })
    try {
      onDone(await renderCrop(picked, { frame: FRAME, zoom: state.zoom, x: state.x, y: state.y }))
    } catch {
      notifyError(t('con.photo.failed'))
      dispatch({ type: 'busy', busy: false })
    }
  }
  const pointer = (event: PointerEvent<HTMLElement>) => ({ px: event.clientX, py: event.clientY })
  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : onCancel())} title={t('con.photo.crop')} width={380}>
      <Box
        role="img"
        aria-label={t('con.photo.cropHint')}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId)
          dispatch({ type: 'down', ...pointer(event) })
        }}
        onPointerMove={(event) => dispatch({ type: 'move', ...pointer(event) })}
        onPointerUp={() => dispatch({ type: 'up' })}
        onPointerCancel={() => dispatch({ type: 'up' })}
        sx={{ position: 'relative', width: FRAME, height: FRAME, mx: 'auto', overflow: 'hidden', borderRadius: '50%', bgcolor: 'surfaceContainer', cursor: state.drag ? 'grabbing' : 'grab', touchAction: 'none', userSelect: 'none' }}
      >
        <img
          src={picked.url}
          alt=""
          draggable={false}
          style={{ position: 'absolute', left: '50%', top: '50%', width: picked.width * scale, height: picked.height * scale, maxWidth: 'none', transform: `translate(calc(-50% + ${state.x}px), calc(-50% + ${state.y}px))`, pointerEvents: 'none' }}
        />
      </Box>
      <Box sx={{ px: 2, pt: 2 }}>
        <Slider min={1} max={MAX_ZOOM} step={0.01} value={state.zoom} onChange={(_, value) => dispatch({ type: 'zoom', zoom: Array.isArray(value) ? (value[0] ?? 1) : value })} aria-label={t('con.photo.zoom')} />
      </Box>
      <DialogActions>
        <Button variant="text" onClick={onCancel}>{t('con.cancel')}</Button>
        <Button variant="text" disabled={state.busy} onClick={() => void apply()}>{t('con.photo.apply')}</Button>
      </DialogActions>
    </Dialog>
  )
}
