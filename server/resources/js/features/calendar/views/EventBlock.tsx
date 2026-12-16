import { Fragment, memo, useSyncExternalStore } from 'react'
import { cn } from '@/ui/shadcn/utils'
import { SIGNAL_BG, type Signal } from '@/ui/theme/signal'
import { useEnv } from '../state/env'
import type { MachineStore } from '../interaction/store'
import type { Block } from '../layout/timegrid'
import { MIN_BLOCK_PX } from './geometry'
import { chipClass, SignalBar } from './chip'

type Props = {
  block: Block
  hourHeight: number
  columnPx: number
  signal: Signal
  tabbable: boolean
  selected: boolean
  editable: boolean
  store: MachineStore
  register: (id: string, element: HTMLElement | null) => void
}

const MAX_SIDE_BY_SIDE = 3
const CASCADE_STEP_PX = 26

export const EventBlock = memo(function EventBlock({ block, hourHeight, columnPx, signal, tabbable, selected, editable, store, register }: Props) {
  const { fmt, t } = useEnv()
  const occurrence = block.occurrence
  const dragging = useSyncExternalStore(
    store.subscribe,
    () => {
      const state = store.get()
      return (state.kind === 'moving' || state.kind === 'resizing') && state.id === occurrence.id
    },
    () => false,
  )
  const cascade = block.columns > MAX_SIDE_BY_SIDE
  const top = (block.startMinute / 60) * hourHeight
  const height = Math.max(MIN_BLOCK_PX, ((block.endMinute - block.startMinute) / 60) * hourHeight - 1)
  const compact = height < 36
  const roomy = height >= 52
  const lines = Math.max(1, Math.floor((height - 20) / 15))
  const narrow = !cascade && columnPx < 80
  const style = {
    top,
    height,
    left: cascade ? `calc(${block.column} * min(${CASCADE_STEP_PX}px, (100% - 48px) / ${block.columns - 1}))` : `${(block.column / block.columns) * 100}%`,
    width: cascade ? `calc(100% - ${block.column} * min(${CASCADE_STEP_PX}px, (100% - 48px) / ${block.columns - 1}) - 3px)` : `calc(${(block.span / block.columns) * 100}% - 3px)`,
    zIndex: cascade ? block.column + 1 : undefined,
  }
  const title = occurrence.title || t('cal.noTitle')
  const range = `${fmt.time(occurrence.startMs)} – ${fmt.time(occurrence.endMs)}`
  const bufferBefore = occurrence.bufferBefore > 0 ? (occurrence.bufferBefore / 60) * hourHeight : 0
  return (
    <Fragment>
      {bufferBefore > 0 && !block.continuesBefore ? (
        <div className={cn('absolute rounded-sm opacity-25', SIGNAL_BG[signal])} style={{ top: top - bufferBefore, height: bufferBefore, left: style.left, width: style.width }} aria-hidden="true" />
      ) : null}
      <div
        ref={(element) => register(occurrence.id, element)}
        role="button"
        tabIndex={tabbable ? 0 : -1}
        className={cn(chipClass(occurrence, selected, dragging), 'group/ev touch-pan-y pr-1.5 pl-2.5 text-xs leading-4', compact ? 'flex items-center gap-1 py-0' : 'pt-0.5', narrow && 'pr-0.5 pl-2')}
        style={style}
        data-occ={occurrence.id}
        aria-label={`${title}, ${range}${occurrence.location ? `, ${occurrence.location}` : ''}`}
        aria-pressed={selected}
        title={`${title}\n${range}`}
      >
        <SignalBar signal={signal} />
        {editable && !block.continuesBefore ? <div className="absolute inset-x-0 top-0 z-1 h-1.5 cursor-ns-resize" data-handle="start" /> : null}
        <span className={cn('block truncate font-medium', roomy && 'whitespace-normal', compact && 'flex-none')} style={roomy ? { display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: lines } : undefined}>
          {title}
        </span>
        {narrow ? null : <span className={cn('block truncate text-muted-foreground', compact && 'min-w-0 flex-1')}>{compact ? fmt.time(occurrence.startMs) : range}</span>}
        {roomy && !narrow && occurrence.location ? <span className="block truncate text-muted-foreground">{occurrence.location}</span> : null}
        {editable && !block.continuesAfter ? (
          <div className="absolute inset-x-0 bottom-0 z-1 h-1.5 cursor-ns-resize" data-handle="end">
            <span className="absolute bottom-0.5 left-1/2 hidden h-0.5 w-4 -translate-x-1/2 rounded-sm bg-subtle group-hover/ev:block" />
          </div>
        ) : null}
      </div>
    </Fragment>
  )
})
