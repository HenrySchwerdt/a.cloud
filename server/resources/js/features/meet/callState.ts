import type { StageLayout } from './layout'

export type Overlay = 'people' | 'chat' | 'settings' | null

export type CallState = { overlay: Overlay; seen: number; layout: StageLayout }

export type CallAction = { type: 'overlay'; overlay: Overlay } | { type: 'seen'; seen: number } | { type: 'layout'; layout: StageLayout }

export const CALL_START: CallState = { overlay: null, seen: 0, layout: 'grid' }

export function callReducer(state: CallState, action: CallAction): CallState {
  switch (action.type) {
    case 'overlay':
      return { ...state, overlay: action.overlay }
    case 'seen':
      return { ...state, seen: action.seen }
    case 'layout':
      return { ...state, layout: action.layout }
  }
}
