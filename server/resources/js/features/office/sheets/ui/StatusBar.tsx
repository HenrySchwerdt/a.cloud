import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useT, useLocale } from '@/i18n'
import { summarize } from '../engine/summary'
import type { SheetStore } from '../engine/SheetStore'
import { lastRange } from '../engine/selection'
import { useSheet } from './useSheet'

export function StatusBar({ store }: { store: SheetStore }) {
  const t = useT()
  const locale = useLocale()
  const selection = useSheet(store, (state) => state.selection)
  const data = useSheet(store, (state) => state.data.get(state.activeId))
  const computed = useSheet(store, (state) => state.computed.get(state.activeId))
  const range = lastRange(selection)
  const cells = selection.ranges.length > 1 || range.top !== range.bottom || range.left !== range.right
  if (!cells || !data) return null
  const summary = summarize(selection, data, computed)
  if (summary.count === 0) return null
  const format = new Intl.NumberFormat(locale, { maximumFractionDigits: 6 })
  const items = [
    summary.numbers > 0 ? t('sheets.status.sum', { value: format.format(summary.sum) }) : null,
    summary.numbers > 0 ? t('sheets.status.average', { value: format.format(summary.average) }) : null,
    t('sheets.status.count', { value: format.format(summary.count) }),
    summary.numbers > 0 && summary.numbers !== summary.count ? t('sheets.status.countNumbers', { value: format.format(summary.numbers) }) : null,
    summary.numbers > 1 ? t('sheets.status.min', { value: format.format(summary.min) }) : null,
    summary.numbers > 1 ? t('sheets.status.max', { value: format.format(summary.max) }) : null,
  ].filter((item): item is string => item !== null)
  return (
    <Box role="status" aria-label={t('sheets.status.explore')} sx={{ position: 'absolute', right: 24, bottom: 8, zIndex: 4, display: 'flex', gap: 2, px: 2, py: 0.75, bgcolor: '#f0f4f9', color: '#1f1f1f', borderRadius: '8px', boxShadow: '0 1px 3px rgba(60,64,67,0.3)' }}>
      {items.map((item) => <Typography key={item} variant="body2" sx={{ fontSize: 13, whiteSpace: 'nowrap' }}>{item}</Typography>)}
    </Box>
  )
}
