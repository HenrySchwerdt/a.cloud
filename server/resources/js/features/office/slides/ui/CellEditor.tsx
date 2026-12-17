import type { KeyboardEvent } from 'react'
import type { PresentationModel } from '@/types/api'
import { TextEditor } from '../edit/TextEditor'
import { stopEditing } from '../engine/actions'
import type { SlidesStore } from '../engine/SlidesStore'
import { commitCell, stepCell } from '../engine/tableActions'
import { hexOf } from '../render/style'
import type { TableShape } from '../ops/tableOps'

type Props = { store: SlidesStore; table: TableShape; row: number; col: number; unit: number; theme: PresentationModel['theme'] }

export function CellEditor({ store, table, row, col, unit, theme }: Props) {
  const cell = table.rows[row]?.cells[col]
  if (!cell) return null
  const onKeyDownCapture = (event: KeyboardEvent) => {
    if (event.key !== 'Tab') return
    event.preventDefault()
    event.stopPropagation()
    stepCell(store, event.shiftKey ? -1 : 1)
  }
  return (
    <div className="size-full" onKeyDownCapture={onKeyDownCapture} role="presentation">
      <TextEditor
        shapeId={`${table.id}:${row}:${col}`}
        body={cell.text}
        placeholder={null}
        scale={unit * 12700}
        theme={theme}
        color={hexOf(theme.colors.dk1 ?? '#000000')}
        onCommit={(body) => commitCell(store, table.id, row, col, body)}
        onExit={() => stopEditing(store)}
        onApi={(api) => store.set({ editor: api })}
        selectAll={false}
        onInput={() => store.set({ tick: store.getState().tick + 1 })}
      />
    </div>
  )
}
