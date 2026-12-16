import { useReducer, useRef } from 'react'
import { createPortal } from 'react-dom'
import { router, usePage } from '@inertiajs/react'
import Box from '@mui/material/Box'
import { Button } from '@/ui/Button'
import { useLocale } from '@/i18n'
import { useIsPhone } from '@/ui/hooks/useMediaQuery'
import { NAV_SLOT, useSlot } from '@/ui/hooks/slot'
import { useLoadOnChange } from '@/ui/hooks/useLoadOnChange'
import { useMinuteClock } from '@/ui/hooks/useMinuteClock'
import { calendarTranslator } from '../messages'
import { CalendarEnvContext, type CalendarEnv, type ContextSlots } from '../state/env'
import { initialViewState, reduceView } from '../state/viewState'
import { stepAnchor, isGridView, type ViewKind } from '../state/range'
import type { CalendarStore } from '../state/store'
import type { BusyInterval, Person } from '../engine/model'
import { MS_DAY, MS_MINUTE, zoneTable } from '../engine/time'
import { loadParser, useParser } from '../nlp/loader'
import { FindTimePanel } from '../ui/FindTimePanel'
import { makeFormatter } from '../ui/format'
import { Sidebar } from '../ui/Sidebar'
import { TopBar } from '../ui/TopBar'
import { AgendaView } from './AgendaView'
import { MonthView } from './MonthView'
import { createActions, derivedInterval } from './pageActions'
import { PageDialogs } from './PageDialogs'
import { TimeGrid } from './TimeGrid'
import { useCalendarModel } from './useCalendarModel'
import { usePageKeys } from './usePageKeys'
import styles from './page.module.css'
import { PlusIcon } from 'lucide-react'

export type CalendarPageProps = {
  store: CalendarStore
  displayZone: string
  myEmail: string
  people: readonly Person[]
  busy: ReadonlyMap<string, readonly BusyInterval[]>
  slots: ContextSlots
  weekStart: number
  isSample: boolean
  onRange?: (range: { fromMs: number; toMs: number }) => void
  zones: readonly string[]
  initialView?: ViewKind
  initialDay?: number
}

export function CalendarPage(props: CalendarPageProps) {
  const locale = useLocale()
  const phone = useIsPhone()
  const navSlot = useSlot(NAV_SLOT)
  const now = useMinuteClock()
  const t = calendarTranslator(locale)
  const fmt = makeFormatter(locale, props.displayZone)
  const env: CalendarEnv = { store: props.store, displayZone: props.displayZone, myEmail: props.myEmail, people: props.people, busy: props.busy, slots: props.slots, weekStart: props.weekStart, locale, t, fmt, now, isSample: props.isSample }
  const todayNow = Math.floor(zoneTable(props.displayZone).instantToLocal(now) / MS_DAY)
  const [view, dispatch] = useReducer(reduceView, undefined, () => initialViewState(props.initialDay ?? todayNow, props.initialView ?? (phone ? 'day' : 'week')))
  const model = useCalendarModel(env, view)
  const table = zoneTable(props.displayZone)
  useLoadOnChange(`${model.range.fromDay}:${model.range.toDay}:${props.displayZone}`, () =>
    props.onRange?.({ fromMs: table.localToInstant((model.range.fromDay - 7) * MS_DAY), toMs: table.localToInstant((model.range.toDay + 7) * MS_DAY) }),
  )
  const parser = useParser()
  const registry = useRef(new Map<string, HTMLElement>())
  const mainRef = useRef<HTMLDivElement>(null)
  const centre = () => {
    const rect = mainRef.current?.getBoundingClientRect()
    return { x: (rect?.left ?? 0) + Math.max(16, (rect?.width ?? 600) / 2 - 224), y: (rect?.top ?? 0) + 120 }
  }
  const nowLocal = zoneTable(props.displayZone).instantToLocal(now)
  const actions = createActions({
    env,
    view,
    dispatch,
    occurrences: model.occurrenceMap,
    parse: parser ? (text) => parser.parseQuick(text, nowLocal, locale) : null,
    nowLocal,
  })
  const register = (id: string, element: HTMLElement | null) => {
    if (element) registry.current.set(id, element)
    else registry.current.delete(id)
  }
  const store = props.store
  const undoable = model.state.undoStack.length > 0
  const keys = usePageKeys({ env, view, dispatch, model, actions, registry, centre })

  const popover = view.popover ? model.occurrenceMap.get(view.popover.occurrenceId) ?? null : null
  const parsedQuick = view.quick && parser && view.quick.title ? parser.parseQuick(view.quick.title, nowLocal, locale) : null
  const quickInterval = view.quick ? derivedInterval(view.quick, parsedQuick) : null
  const editing = view.editor?.occurrenceId ? model.occurrenceMap.get(view.editor.occurrenceId) : undefined
  const title = phone ? fmt.monthShort(view.anchorDay) : view.view === 'day' ? fmt.dayLong(view.anchorDay) : view.view === 'month' ? fmt.monthYear(view.anchorDay) : fmt.rangeTitle(model.range.fromDay, model.range.toDay - 1)
  const openCreate = () => {
    loadParser()
    const start = Math.ceil((env.now + MS_MINUTE) / (30 * MS_MINUTE)) * 30 * MS_MINUTE
    const local = Math.round(zoneTable(props.displayZone).instantToLocal(start) / MS_MINUTE)
    const day = model.days.includes(model.today) || !isGridView(view.view) ? model.today : (model.days[0] ?? model.today)
    const minute = model.days.includes(model.today) ? local : day * 1440 + 9 * 60
    actions.openQuick({ start: minute, end: minute + 60, allDay: false }, centre())
  }
  const createRequested = new URL(usePage().url, 'http://local').searchParams.get('new') === '1'
  useLoadOnChange(createRequested ? 'new' : 'idle', () => {
    if (!createRequested) return
    openCreate()
    router.replace({ url: '/calendar', preserveState: true })
  })
  const gotoPicked = (index: number) => {
    const suggestion = model.suggestions[index]
    dispatch({ type: 'findTime', value: { picked: index } })
    if (!suggestion) return
    const day = Math.floor(zoneTable(props.displayZone).instantToLocal(suggestion.startMs) / MS_DAY)
    if (!model.days.includes(day)) dispatch({ type: 'goto', day })
  }
  const createFromSuggestion = () => {
    if (!model.suggestionInterval) return
    loadParser()
    actions.openQuick(model.suggestionInterval, centre(), view.findTime.people)
  }

  const grid = isGridView(view.view)
  const main = grid ? (
    <TimeGrid
      days={model.days}
      occurrences={model.occurrences}
      colors={model.colors}
      editableCalendars={model.editableCalendars}
      hourHeight={view.hourHeight}
      selectedId={view.selectedId}
      pending={quickInterval}
      pendingTitle={parsedQuick?.title || view.quick?.title || ''}
      suggestion={model.suggestionInterval}
      lanes={model.lanes}
      createColor={model.colors.get(view.quick?.calendarId ?? '') ?? '#039be5'}
      secondZone={view.secondZone}
      workStart={model.workStart}
      workEnd={model.workEnd}
      scrollKey={`${view.view}`}
      onEmit={actions.handleEmit}
      onGotoDay={(day) => dispatch({ type: 'gotoView', day, view: 'day' })}
      onEventKey={keys.onEventKey}
      register={register}
      showWeek={view.view === 'week' || view.view === 'workweek'}
    />
  ) : view.view === 'month' ? (
    <div className={phone ? styles.monthSplit : undefined} style={{ height: '100%' }}>
      <div className={phone ? styles.monthTop : undefined} style={phone ? undefined : { height: '100%' }}>
        <MonthView
          weekStarts={model.weekStarts}
          anchorMonth={view.anchorDay}
          occurrences={model.occurrences}
          colors={model.colors}
          editableCalendars={model.editableCalendars}
          selectedId={view.selectedId}
          compact={phone}
          weekStart={props.weekStart}
          onEmit={actions.handleEmit}
          onGotoDay={(day) => (phone ? dispatch({ type: 'goto', day }) : dispatch({ type: 'gotoView', day, view: 'day' }))}
          onEventKey={keys.onEventKey}
          register={register}
        />
      </div>
      {phone ? (
        <div className={styles.monthList}>
          <AgendaView fromDay={view.anchorDay} toDay={view.anchorDay + 1} today={model.today} occurrences={model.occurrences} colors={model.colors} onOpen={(id, at) => actions.handleEmit({ kind: 'click-event', id }, at)} emptyText={t('cal.noEventsDay')} />
        </div>
      ) : null}
    </div>
  ) : (
    <AgendaView fromDay={model.range.fromDay} toDay={model.range.toDay} today={model.today} occurrences={model.occurrences} colors={model.colors} onOpen={(id, at) => actions.handleEmit({ kind: 'click-event', id }, at)} emptyText={t('cal.agenda.empty')} />
  )

  const sidebar = (
    <Sidebar
      calendars={model.state.calendars}
      anchorDay={view.anchorDay}
      today={model.today}
      rangeFrom={model.range.fromDay}
      rangeTo={model.range.toDay}
      counts={model.counts}
      findTimeOpen={view.findTime.open}
      canFindTime={props.people.length > 0}
      onCreate={() => {
        dispatch({ type: 'drawer', value: false })
        openCreate()
      }}
      onFindTime={() => dispatch({ type: 'findTime', value: { open: !view.findTime.open, picked: null } })}
      onPick={(day) => dispatch({ type: 'goto', day })}
      onMonth={(day) => dispatch({ type: 'goto', day })}
      onToggle={(id, visible) => store.setCalendarVisible(id, visible)}
    />
  )

  return (
    <CalendarEnvContext.Provider value={env}>
      <div className={styles.page}>
        <Box sx={{ display: view.editor ? 'none' : 'contents' }}>
        <TopBar
          hidden={view.editor !== null}
          title={title}
          view={view.view}
          canUndo={undoable}
          canRedo={model.state.redoStack.length > 0}
          secondZone={view.secondZone}
          zones={props.zones}
          onView={(next) => dispatch({ type: 'view', view: next })}
          onPrev={() => dispatch({ type: 'goto', day: stepAnchor(view.view, view.anchorDay, -1) })}
          onNext={() => dispatch({ type: 'goto', day: stepAnchor(view.view, view.anchorDay, 1) })}
          onToday={() => dispatch({ type: 'goto', day: model.today })}
          onUndo={() => store.undo()}
          onRedo={() => store.redo()}
          onSecondZone={(zone) => dispatch({ type: 'secondZone', value: zone })}
          onShortcuts={() => dispatch({ type: 'shortcuts', value: true })}
        />
        <div className={styles.body}>
          {navSlot && !view.editor ? createPortal(sidebar, navSlot) : null}
          <div ref={mainRef} className={styles.main} tabIndex={-1}>
            {main}
            {props.isSample && !phone ? <span className={styles.sample}>{t('cal.sampleBanner')}</span> : null}
          </div>
          {view.findTime.open ? (
            <div className={styles.panel}>
              <FindTimePanel
                directory={props.people}
                selected={view.findTime.people}
                duration={view.findTime.duration}
                relax={view.findTime.relax}
                suggestions={model.suggestions}
                picked={view.findTime.picked}
                onPeople={(ids) => dispatch({ type: 'findTime', value: { people: ids, picked: null } })}
                onDuration={(minutes) => dispatch({ type: 'findTime', value: { duration: minutes, picked: null } })}
                onRelax={(relax) => dispatch({ type: 'findTime', value: { relax, picked: null } })}
                onPick={gotoPicked}
                onCreate={createFromSuggestion}
                onClose={() => dispatch({ type: 'findTime', value: { open: false, picked: null } })}
              />
            </div>
          ) : null}
        </div>
        {phone ? (
          <Box sx={{ position: 'fixed', right: 16, bottom: 20, zIndex: 1100 }}>
            <Button variant="fab" icon={PlusIcon} aria-label={t('cal.create')} onClick={openCreate} style={{ minWidth: 56, width: 56, height: 56, padding: 0 }} />
          </Box>
        ) : null}
        </Box>
        <PageDialogs
          view={view}
          dispatch={dispatch}
          model={model}
          actions={actions}
          people={props.people}
          displayZone={props.displayZone}
          myEmail={props.myEmail}
          parsedQuick={parsedQuick}
          quickInterval={quickInterval}
          editing={editing}
          popover={popover}
        />
        <Box className={styles.visuallyHidden} role="status" aria-live="polite">
          {view.announcement}
        </Box>
      </div>
    </CalendarEnvContext.Provider>
  )
}

