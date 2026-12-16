import { useSyncExternalStore } from 'react'
import Box from '@mui/material/Box'
import { useT } from '@/i18n'
import type { DocsEngine } from '../engine/DocsEngine'
import { OutsideHandles } from './OutsideHandles'
import { ResizeHandles } from './ResizeHandles'
import { TableBar } from './TableBar'

type Props = { engine: DocsEngine; zoom: number }

export function TableControls({ engine, zoom }: Props) {
  const t = useT()
  const layout = useSyncExternalStore(engine.subscribe, engine.getTableLayout, engine.getTableLayout)
  if (!layout) return null
  return (
    <Box sx={{ position: 'absolute', inset: 0, pointerEvents: 'none', '& > *': { pointerEvents: 'auto' } }}>
      <ResizeHandles engine={engine} layout={layout} zoom={zoom} label={(key) => (key === 'column' ? t('office.table.resizeColumn') : t('office.table.resizeRow'))} />
      <OutsideHandles engine={engine} layout={layout} zoom={zoom} />
      <TableBar engine={engine} layout={layout} />
    </Box>
  )
}
