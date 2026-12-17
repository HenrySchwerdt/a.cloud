import { useState } from 'react'
import { useT } from '@/i18n'
import { GridPicker, Surface, ToolbarButton } from '@/ui/kit'
import { OfficeIcon, useRovingProps } from '../sharedShell'

type Props = { disabled: boolean; onInsert: (rows: number, columns: number) => void }

export function TablePicker({ disabled, onInsert }: Props) {
  const t = useT()
  const roving = useRovingProps('table')
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  return (
    <>
      <ToolbarButton {...roving} icon={<OfficeIcon name="table_chart" size={20} />} label={t('slides.table.label')} disabled={disabled} onClick={(event) => setAnchor(event.currentTarget)} />
      <Surface open={anchor !== null} anchor={anchor} onClose={() => setAnchor(null)} label={t('slides.table.label')}>
        <GridPicker columns={8} rows={6} caption={(rows, columns) => t('office.table.size', { rows, cols: columns })} onPick={(rows, columns) => { setAnchor(null); onInsert(rows, columns) }} />
      </Surface>
    </>
  )
}
