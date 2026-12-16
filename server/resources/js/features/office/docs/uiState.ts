import type { ModeId } from '../shell/types'

export type DialogId = 'link' | 'image' | 'alt' | 'wordCount' | 'page' | 'symbols' | null

export type FindMode = 'find' | 'replace' | null

export type UiState = { mode: ModeId; zoom: number; rulers: boolean; dialog: DialogId; outline: boolean; find: FindMode }

export type UiAction =
  | { type: 'mode'; mode: ModeId }
  | { type: 'zoom'; zoom: number }
  | { type: 'toggleRulers' }
  | { type: 'toggleOutline' }
  | { type: 'find'; mode: FindMode }
  | { type: 'dialog'; dialog: DialogId }

export const INITIAL_UI: UiState = { mode: 'edit', zoom: 1, rulers: true, dialog: null, outline: false, find: null }

export const clampZoom = (zoom: number): number => Math.min(2, Math.max(0.5, Math.round(zoom * 100) / 100))

export function uiReducer(state: UiState, action: UiAction): UiState {
  switch (action.type) {
    case 'mode':
      return { ...state, mode: action.mode }
    case 'zoom':
      return { ...state, zoom: clampZoom(action.zoom) }
    case 'toggleRulers':
      return { ...state, rulers: !state.rulers }
    case 'toggleOutline':
      return { ...state, outline: !state.outline }
    case 'find':
      return { ...state, find: action.mode }
    case 'dialog':
      return { ...state, dialog: action.dialog }
  }
}
