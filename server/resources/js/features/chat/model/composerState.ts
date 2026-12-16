import type { ChatMedia } from '@/types/api'

export type Attached = { mediaId: string; media: ChatMedia }

export type ComposerState = { text: string; caret: number; active: number; dismissed: boolean; attached: Attached | null; busy: boolean }

export type ComposerAction =
  | { type: 'type'; text: string; caret: number }
  | { type: 'caret'; caret: number }
  | { type: 'move'; active: number }
  | { type: 'dismiss' }
  | { type: 'attach'; attached: Attached | null }
  | { type: 'busy'; busy: boolean }
  | { type: 'sent' }

export function initialComposer(text: string): ComposerState {
  return { text, caret: text.length, active: 0, dismissed: false, attached: null, busy: false }
}

export function composerReducer(state: ComposerState, action: ComposerAction): ComposerState {
  switch (action.type) {
    case 'type':
      return { ...state, text: action.text, caret: action.caret, active: 0, dismissed: false }
    case 'caret':
      return { ...state, caret: action.caret }
    case 'move':
      return { ...state, active: action.active }
    case 'dismiss':
      return { ...state, dismissed: true }
    case 'attach':
      return { ...state, attached: action.attached }
    case 'busy':
      return { ...state, busy: action.busy }
    case 'sent':
      return { ...initialComposer(''), busy: state.busy }
  }
}
