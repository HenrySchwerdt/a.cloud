import type { ChatMedia } from '@/types/api'

export type Attached = { mediaId: string; media: ChatMedia }

export type UploadState = { status: 'idle' | 'uploading' | 'failed'; file: File | null; percent: number }

export type ComposerState = { text: string; caret: number; active: number; dismissed: boolean; attached: Attached | null; busy: boolean; upload: UploadState; sendFailed: boolean }

export type ComposerAction =
  | { type: 'type'; text: string; caret: number }
  | { type: 'caret'; caret: number }
  | { type: 'move'; active: number }
  | { type: 'dismiss' }
  | { type: 'attach'; attached: Attached | null }
  | { type: 'busy'; busy: boolean }
  | { type: 'sent' }
  | { type: 'sendFailed' }
  | { type: 'uploading'; file: File }
  | { type: 'progress'; percent: number }
  | { type: 'uploadFailed' }
  | { type: 'uploadDone'; attached: Attached }
  | { type: 'uploadRemoved' }

export const IDLE: UploadState = { status: 'idle', file: null, percent: 0 }

export function initialComposer(text: string): ComposerState {
  return { text, caret: text.length, active: 0, dismissed: false, attached: null, busy: false, upload: IDLE, sendFailed: false }
}

export function composerReducer(state: ComposerState, action: ComposerAction): ComposerState {
  switch (action.type) {
    case 'type':
      return { ...state, text: action.text, caret: action.caret, active: 0, dismissed: false, sendFailed: false }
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
    case 'sendFailed':
      return { ...state, sendFailed: true }
    case 'uploading':
      return { ...state, upload: { status: 'uploading', file: action.file, percent: 0 }, attached: null }
    case 'progress':
      return state.upload.status === 'uploading' ? { ...state, upload: { ...state.upload, percent: action.percent } } : state
    case 'uploadFailed':
      return { ...state, upload: { ...state.upload, status: 'failed' } }
    case 'uploadDone':
      return { ...state, attached: action.attached, upload: IDLE }
    case 'uploadRemoved':
      return { ...state, upload: IDLE, attached: null }
  }
}
