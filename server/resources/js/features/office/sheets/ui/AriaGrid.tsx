import Box from '@mui/material/Box'
import { useT } from '@/i18n'
import { columnLabel, rangeSize } from '../engine/addr'
import { selectionLabel } from '../engine/navigation'
import { lastRange } from '../engine/selection'
import { cellIn, valueIn } from '../engine/read'
import type { SheetStore } from '../engine/SheetStore'
import { showValue } from '../engine/values'
import { useSheet } from './useSheet'

const HIDDEN = { position: 'absolute', width: 1, height: 1, p: 0, m: '-1px', overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap', border: 0 } as const

export function AriaGrid({ store }: { store: SheetStore }) {
  const t = useT()
  const selection = useSheet(store, (state) => state.selection)
  const data = useSheet(store, (state) => state.data.get(state.activeId))
  const computed = useSheet(store, (state) => state.computed.get(state.activeId))
  const styles = useSheet(store, (state) => state.styles)
  const locale = useSheet(store, (state) => state.locale)
  const { active } = selection
  const cell = cellIn(data, active.row, active.col)
  const style = cell?.s === undefined ? undefined : styles[cell.s]
  const text = showValue(valueIn(data, computed, active.row, active.col), style, locale).text
  const range = lastRange(selection)
  const size = rangeSize(range)
  const many = size.rows * size.cols > 1
  return (
    <Box role="grid" aria-label={t('office.sheet.grid')} aria-rowcount={data?.rowCount ?? 0} aria-colcount={data?.colCount ?? 0} sx={HIDDEN}>
      <Box role="row" aria-rowindex={active.row + 1}>
        <Box role="gridcell" aria-colindex={active.col + 1} aria-selected aria-label={`${columnLabel(active.col)}${active.row + 1}`}>
          {text}
        </Box>
      </Box>
      <Box role="status" aria-live="polite">{many ? selectionLabel(selection) : ''}</Box>
    </Box>
  )
}
