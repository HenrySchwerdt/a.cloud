import type { ChatCallJoin } from '@/types/api'
import type { Target } from './target'

export type RoomState = { target: Target | null; call: { join: ChatCallJoin; video: boolean } | null; panel: 'details' | 'closed' }

export type RoomAction = { type: 'target'; target: Target | null } | { type: 'call'; call: RoomState['call'] } | { type: 'panel' }

export const ROOM_START: RoomState = { target: null, call: null, panel: 'details' }

export function roomReducer(state: RoomState, action: RoomAction): RoomState {
  switch (action.type) {
    case 'target':
      return { ...state, target: action.target }
    case 'call':
      return { ...state, call: action.call }
    case 'panel':
      return { ...state, panel: state.panel === 'details' ? 'closed' : 'details' }
  }
}
