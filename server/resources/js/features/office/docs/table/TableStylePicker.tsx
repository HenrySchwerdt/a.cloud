import { useState } from 'react'
import type { Node as PmNode } from 'prosemirror-model'
import { useT, type MessageKey } from '@/i18n'
import { Gallery, Surface, ToolbarButton } from '@/ui/kit'
import type { DocsEngine } from '../engine/DocsEngine'
import { OfficeIcon, useRovingProps } from '../sharedShell'
import { TableSample } from './TableSample'
import { applyTemplate, TABLE_TEMPLATES } from './templates'
import { restoreTable, tableAt } from './tableOps'

const NAMES: Record<string, MessageKey> = {
  plain: 'office.table.style.plain',
  header: 'office.table.style.header',
  banded: 'office.table.style.banded',
  gray: 'office.table.style.gray',
  green: 'office.table.style.green',
  amber: 'office.table.style.amber',
}

type Open = { anchor: HTMLElement; snapshot: PmNode }

export function TableStylePicker({ engine }: { engine: DocsEngine }) {
  const t = useT()
  const roving = useRovingProps('styles')
  const [open, setOpen] = useState<Open | null>(null)
  const revert = () => {
    if (open) void engine.exec(restoreTable(open.snapshot))
  }
  const close = () => {
    revert()
    setOpen(null)
  }
  return (
    <>
      <ToolbarButton
        {...roving}
        icon={<OfficeIcon name="table_view" size={20} />}
        label={t('office.table.styles')}
        menu
        width={44}
        onClick={(event) => {
          const found = tableAt(engine.getState())
          if (found) setOpen({ anchor: event.currentTarget, snapshot: found.node })
        }}
      />
      <Surface open={open !== null} anchor={open?.anchor ?? null} onClose={close} label={t('office.table.styles')} restoreFocus={false}>
        <Gallery
          columns={3}
          items={TABLE_TEMPLATES.map((template) => ({ id: template.id, label: t(NAMES[template.id] ?? 'office.table.style.plain'), preview: <TableSample template={template} /> }))}
          onHighlight={(id) => {
            const template = TABLE_TEMPLATES.find((candidate) => candidate.id === id)
            if (template) void engine.exec(applyTemplate(template, false))
            else revert()
          }}
          onPick={(id) => {
            const template = TABLE_TEMPLATES.find((candidate) => candidate.id === id)
            revert()
            setOpen(null)
            if (template) void engine.exec(applyTemplate(template))
          }}
        />
      </Surface>
    </>
  )
}
