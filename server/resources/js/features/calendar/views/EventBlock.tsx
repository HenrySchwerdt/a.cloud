import { Fragment, memo, useSyncExternalStore } from 'react'
import { useEnv } from '../state/env'
import type { MachineStore } from '../interaction/store'
import type { Occurrence } from '../engine/occurrence'
import type { Block } from '../layout/timegrid'
import type { Swatch } from '../ui/palette'
import type { CssVars } from './css-vars'
import { MIN_BLOCK_PX } from './geometry'
import blocks from './blocks.module.css'

type Props = {
  block: Block
  hourHeight: number
  columnPx: number
  swatch: Swatch
  tabbable: boolean
  selected: boolean
  editable: boolean
  store: MachineStore
  register: (id: string, element: HTMLElement | null) => void
}

export function visualClasses(occurrence: Occurrence): string {
  const classes: string[] = []
  if (occurrence.myStatus === 'declined') classes.push(blocks.evDeclined ?? '')
  else if (occurrence.myStatus === 'needs-action') classes.push(blocks.evOutline ?? '')
  else if (occurrence.kind === 'focus') classes.push(blocks.evFocus ?? '')
  else if (occurrence.kind === 'travel') classes.push(blocks.evTravel ?? '')
  else if (!occurrence.busy) classes.push(blocks.evFree ?? '')
  else if (occurrence.status === 'tentative' || occurrence.myStatus === 'tentative') classes.push(blocks.evTentative ?? '')
  return classes.join(' ')
}

const MAX_SIDE_BY_SIDE = 3
const CASCADE_STEP_PX = 26

export const EventBlock = memo(function EventBlock({ block, hourHeight, columnPx, swatch, tabbable, selected, editable, store, register }: Props) {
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
  const style: CssVars = {
    top,
    height,
    left: cascade ? `calc(${block.column} * min(${CASCADE_STEP_PX}px, (100% - 48px) / ${block.columns - 1}))` : `${(block.column / block.columns) * 100}%`,
    width: cascade ? `calc(100% - ${block.column} * min(${CASCADE_STEP_PX}px, (100% - 48px) / ${block.columns - 1}) - 3px)` : `calc(${(block.span / block.columns) * 100}% - 3px)`,
    zIndex: cascade ? block.column + 1 : undefined,
    '--ev-fill': swatch.fill,
    '--ev-text': swatch.text,
    '--lines': lines,
  }
  const title = occurrence.title || t('cal.noTitle')
  const range = `${fmt.time(occurrence.startMs)} – ${fmt.time(occurrence.endMs)}`
  const className = [
    blocks.ev,
    visualClasses(occurrence),
    compact ? blocks.evCompact : '',
    roomy ? blocks.evWrap : '',
    !cascade && columnPx < 80 ? blocks.evNarrow : '',
    selected ? blocks.evSelected : '',
    dragging ? blocks.evDragging : '',
  ].join(' ')
  const bufferBefore = occurrence.bufferBefore > 0 ? (occurrence.bufferBefore / 60) * hourHeight : 0
  const bufferStyle: CssVars = { top: top - bufferBefore, height: bufferBefore, left: style.left, width: style.width, '--ev-fill': swatch.fill }
  return (
    <Fragment>
      {bufferBefore > 0 && !block.continuesBefore ? <div className={blocks.buffer} style={bufferStyle} aria-hidden="true" /> : null}
      <div
        ref={(element) => register(occurrence.id, element)}
        role="button"
        tabIndex={tabbable ? 0 : -1}
        className={className}
        style={style}
        data-occ={occurrence.id}
        aria-label={`${title}, ${range}${occurrence.location ? `, ${occurrence.location}` : ''}`}
        aria-pressed={selected}
        title={`${title}\n${range}`}
      >
        {editable && !block.continuesBefore ? <div className={`${blocks.handle} ${blocks.handleStart}`} data-handle="start" /> : null}
        <span className={blocks.evTitle}>{title}</span>
        <span className={blocks.evMeta}>{compact ? fmt.time(occurrence.startMs) : range}</span>
        {roomy && occurrence.location ? <span className={blocks.evMeta}>{occurrence.location}</span> : null}
        {editable && !block.continuesAfter ? <div className={`${blocks.handle} ${blocks.handleEnd}`} data-handle="end" /> : null}
      </div>
    </Fragment>
  )
})
