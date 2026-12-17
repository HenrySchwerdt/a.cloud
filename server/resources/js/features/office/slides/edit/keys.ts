import type { KeyboardEvent } from 'react'
import * as actions from '../engine/actions'
import type { SlidesStore } from '../engine/SlidesStore'
import { GRID_EMU } from './gestures'

const STEPS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
const FINE = 12700

function typing(target: EventTarget): boolean {
  return target instanceof HTMLElement && (target.isContentEditable || target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
}

export function handleKey(store: SlidesStore, event: KeyboardEvent): void {
  if (typing(event.target) || event.metaKey || event.ctrlKey || event.altKey) return
  const state = store.getState()
  const step = STEPS[event.key]
  if (step && state.selection.length > 0 && state.writable) {
    const size = event.shiftKey ? GRID_EMU : FINE
    actions.nudge(store, step[0] * size, step[1] * size)
    return event.preventDefault()
  }
  if (step && state.selection.length === 0) {
    const index = state.model.slides.findIndex((slide) => slide.id === state.currentId)
    const next = state.model.slides[index + (step[0] + step[1] > 0 ? 1 : -1)]
    if (next) actions.selectSlide(store, next.id)
    return event.preventDefault()
  }
  if ((event.key === 'Delete' || event.key === 'Backspace') && state.writable) {
    actions.deleteSelection(store)
    return event.preventDefault()
  }
  if (event.key === 'Enter' && state.selection.length === 1 && state.writable) {
    actions.startEditing(store, state.selection[0] ?? '')
    return event.preventDefault()
  }
  if (event.key === 'Escape') actions.selectShapes(store, [])
}
