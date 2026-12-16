import { useState } from 'react'
import Box from '@mui/material/Box'
import { useT, type MessageKey } from '@/i18n'
import { Gallery, GridPicker } from '@/ui/kit'
import { insertTable } from './commands/insert'
import type { DocsEngine } from './engine/DocsEngine'
import { TableSample } from './table/TableSample'
import { applyTemplate, TABLE_TEMPLATES } from './table/templates'

const NAMES: Record<string, MessageKey> = {
  plain: 'office.table.style.plain',
  header: 'office.table.style.header',
  banded: 'office.table.style.banded',
  gray: 'office.table.style.gray',
  green: 'office.table.style.green',
  amber: 'office.table.style.amber',
}

type Props = { engine: DocsEngine; close: () => void }

export function TableMenu({ engine, close }: Props) {
  const t = useT()
  const [size, setSize] = useState({ rows: 3, columns: 4 })
  const page = engine.getPage()
  const width = page.width - page.margin.left - page.margin.right
  const insert = (rows: number, columns: number, templateId: string) => {
    close()
    engine.exec(insertTable(rows, columns, width))
    const template = TABLE_TEMPLATES.find((candidate) => candidate.id === templateId)
    if (template) engine.exec(applyTemplate(template))
  }
  return (
    <Box sx={{ display: 'grid', gap: 1.5, p: 0.5, width: 'max-content' }}>
      <GridPicker columns={12} rows={8} caption={(rows, columns) => t('office.table.size', { rows, cols: columns })} onHighlight={(next) => (next ? setSize(next) : undefined)} onPick={(rows, columns) => insert(rows, columns, 'plain')} />
      <Gallery
        columns={3}
        items={TABLE_TEMPLATES.map((template) => ({ id: template.id, label: t(NAMES[template.id] ?? 'office.table.style.plain'), preview: <TableSample template={template} /> }))}
        onPick={(id) => insert(size.rows, size.columns, id)}
      />
    </Box>
  )
}
