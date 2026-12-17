import type { Dispatch, KeyboardEvent, RefObject } from 'react'
import { useHotkeys } from '@/ui/hooks/useHotkeys'
import type { CalendarEnv } from '../state/env'
import { stepAnchor, type ViewKind } from '../state/range'
import type { ViewAction, ViewState } from '../state/viewState'
import type { Occurrence } from '../engine/occurrence'
import type { CalendarModel } from './useCalendarModel'
import type { createActions } from './pageActions'

type Params = {
  env: CalendarEnv
  view: ViewState
  dispatch: Dispatch<ViewAction>
  model: CalendarModel
  actions: ReturnType<typeof createActions>
  registry: RefObject<Map<string, HTMLElement>>
  centre: () => { x: number; y: number }
}

const VIEW_KEYS: Record<string, ViewKind> = { d: 'day', '4': '4days', w: 'week', '5': 'workweek', m: 'month', y: 'year', a: 'agenda' }

export function usePageKeys({ env, view, dispatch, model, actions, registry, centre }: Params) {
  const modalOpen = view.quick !== null || view.editor !== null || view.scope !== null || view.deleting !== null || view.shortcuts

  useHotkeys((event) => {
    const key = event.key
    if ((event.ctrlKey || event.metaKey) && key.toLowerCase() === 'z') {
      event.preventDefault()
      if (event.shiftKey) env.store.redo()
      else env.store.undo()
      return
    }
    if (event.ctrlKey || event.metaKey || event.altKey) return
    if (key === 'Escape') {
      if (view.popover) dispatch({ type: 'popover', value: null })
      dispatch({ type: 'select', id: null })
      return
    }
    if (modalOpen) return
    const lower = key.toLowerCase()
    const next = VIEW_KEYS[lower]
    if (next) dispatch({ type: 'view', view: next })
    else if (lower === 't') dispatch({ type: 'goto', day: model.today })
    else if (lower === 'j') dispatch({ type: 'goto', day: stepAnchor(view.view, view.anchorDay, 1) })
    else if (lower === 'k') dispatch({ type: 'goto', day: stepAnchor(view.view, view.anchorDay, -1) })
    else if (lower === 'n' || lower === 'c') {
      event.preventDefault()
      const start = (model.days.includes(model.today) ? model.today : view.anchorDay) * 1440 + 9 * 60
      actions.openQuick({ start, end: start + 60, allDay: false }, centre())
    } else if (key === '?') dispatch({ type: 'shortcuts', value: true })
    else if (key === 'Delete' && view.selectedId) {
      const occurrence = model.occurrenceMap.get(view.selectedId)
      if (occurrence && model.editableCalendars.has(occurrence.calendarId)) actions.requestDelete(occurrence)
    }
  })

  const focusBy = (current: Occurrence, step: number) => {
    const sorted = [...model.occurrences].sort((a, b) => a.startMs - b.startMs || (a.id < b.id ? -1 : 1))
    const index = sorted.findIndex((candidate) => candidate.id === current.id)
    const target = sorted[index + step]
    if (!target) return
    dispatch({ type: 'select', id: target.id })
    registry.current.get(target.id)?.focus()
  }

  const onEventKey = (occurrence: Occurrence, event: KeyboardEvent<HTMLElement>) => {
    const editable = model.editableCalendars.has(occurrence.calendarId)
    const arrow = event.key.startsWith('Arrow') ? event.key.slice(5) : null
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      const rect = event.currentTarget instanceof HTMLElement ? event.currentTarget.getBoundingClientRect() : null
      const target = event.target instanceof Element ? event.target.closest('[data-occ]')?.getBoundingClientRect() : rect
      dispatch({ type: 'select', id: occurrence.id })
      dispatch({ type: 'popover', value: { occurrenceId: occurrence.id, x: (target?.left ?? 200) + 40, y: (target?.top ?? 200) + 20 } })
    } else if ((event.key === 'Delete' || event.key === 'Backspace') && editable) {
      event.preventDefault()
      actions.requestDelete(occurrence)
    } else if (arrow && event.shiftKey && editable) {
      event.preventDefault()
      const horizontal = arrow === 'Left' || arrow === 'Right'
      const sign = arrow === 'Left' || arrow === 'Up' ? -1 : 1
      if (event.altKey) actions.nudge(occurrence, sign * 15, true)
      else if (horizontal) actions.nudge(occurrence, sign * (occurrence.allDay ? 1 : 1440), false)
      else actions.nudge(occurrence, sign * 15, false)
    } else if (arrow) {
      event.preventDefault()
      focusBy(occurrence, arrow === 'Left' || arrow === 'Up' ? -1 : 1)
    } else if (event.key === 'Escape') {
      dispatch({ type: 'select', id: null })
    }
  }

  return { onEventKey }
}
