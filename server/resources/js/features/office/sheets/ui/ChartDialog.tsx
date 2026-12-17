import { useState } from 'react'
import { Button } from '@/ui/Button'
import { Dialog } from '@/ui/Dialog'
import { TextField } from '@/ui/Fields'
import { useT } from '@/i18n'
import { retitleChart } from '../engine/chartEdit'
import type { SheetStore } from '../engine/SheetStore'
import { useSheet } from './useSheet'

export function ChartDialog({ store }: { store: SheetStore }) {
  const t = useT()
  const id = useSheet(store, (state) => state.chartMenu)
  const chart = useSheet(store, (state) => state.data.get(state.activeId)?.charts.find((entry) => entry.id === id))
  const [form, setForm] = useState({ title: chart?.title ?? '', xTitle: chart?.xTitle ?? '', yTitle: chart?.yTitle ?? '' })
  const close = () => { store.set({ panel: null, chartMenu: null }); store.focusGrid() }
  if (!chart) return null
  const save = () => { retitleChart(store, chart.id, form); close() }
  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : close())} title={t('sheets.chart.edit')} width={420}
      actions={<><Button onClick={close}>{t('sheets.dialog.cancel')}</Button><Button variant="filled" onClick={save}>{t('sheets.chart.save')}</Button></>}>
      <form className="flex flex-col gap-3" onSubmit={(event) => { event.preventDefault(); save() }}>
        <TextField label={t('sheets.chart.title')} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} autoFocus />
        <TextField label={t('sheets.chart.xTitle')} value={form.xTitle} onChange={(event) => setForm({ ...form, xTitle: event.target.value })} />
        <TextField label={t('sheets.chart.yTitle')} value={form.yTitle} onChange={(event) => setForm({ ...form, yTitle: event.target.value })} />
      </form>
    </Dialog>
  )
}
