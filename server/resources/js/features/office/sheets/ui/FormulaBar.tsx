import { useState } from 'react'
import { FunctionHints } from './FunctionHints'
import { GhostEditor } from '@/ui/GhostEditor'
import { InlineInput } from '@/ui/kit'
import { ToolbarDivider } from '@/ui/ToolbarDivider'
import { useT } from '@/i18n'
import { parseRangeRef } from '../engine/addr'
import { editText } from '../engine/cellInput'
import { cellIn } from '../engine/read'
import { beginEdit, setEditCaret, setEditText } from '../engine/editing'
import { editKeyDown } from '../engine/keyboard'
import { jumpTo, selectionLabel } from '../engine/navigation'
import type { SheetStore } from '../engine/SheetStore'
import { coloredText } from './CellEditor'
import { useSheet } from './useSheet'

type Props = { store: SheetStore; focusGrid: () => void }

export function FormulaBar({ store, focusGrid }: Props) {
  const t = useT()
  const [draft, setDraft] = useState<string | null>(null)
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const label = useSheet(store, (state) => selectionLabel(state.selection))
  const edit = useSheet(store, (state) => state.edit)
  const active = useSheet(store, (state) => state.selection.active)
  const writable = useSheet(store, (state) => state.writable)
  const data = useSheet(store, (state) => state.data.get(state.activeId))
  const locale = useSheet(store, (state) => state.locale)
  const shown = edit ? edit.text : editText(cellIn(data, active.row, active.col), locale)
  const formula = shown.startsWith('=')
  const go = (text: string) => {
    const range = parseRangeRef(text.replace(/\$/g, ''))
    if (!range) return
    const anchor = { row: range.top, col: range.left }
    store.setSelection({ ranges: [range], anchor, focus: { row: range.bottom, col: range.right }, active: anchor })
    if (range.top === range.bottom && range.left === range.right) jumpTo(store, anchor)
  }
  return (
    <div ref={setAnchor} className="flex h-row flex-none items-center gap-2 border-b border-border bg-background px-2">
      <FunctionHints store={store} anchor={anchor} source="bar" />
      <InlineInput label={t('office.sheet.nameBox')} value={draft ?? label} variant="outlined" width={96} selectOnFocus
        onFocus={() => setDraft(label)}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={() => setDraft(null)}
        onKeyDown={(event) => {
          if (event.key === 'Escape') { setDraft(null); focusGrid() }
          if (event.key !== 'Enter') return
          event.preventDefault()
          go(draft ?? label)
          setDraft(null)
          focusGrid()
        }} />
      <ToolbarDivider className="mx-0" />
      <span aria-hidden className="w-6 flex-none text-center font-serif text-md text-subtle italic">fx</span>
      <div
        className="flex min-w-0 flex-1 text-sm"
        onKeyDown={(event) => {
          if (!store.state.edit) return
          if (editKeyDown(store, event) === 'handled') {
            event.preventDefault()
            if (!store.state.edit) focusGrid()
          }
        }}
        onSelect={(event) => {
          const target = event.target
          if (target instanceof HTMLTextAreaElement && store.state.edit?.source === 'bar') setEditCaret(store, target.selectionStart, target.selectionEnd)
        }}>
        <GhostEditor label={t('office.sheet.formula')} value={shown} readOnly={!writable} overlay={formula ? coloredText(shown) : undefined}
          onFocus={() => beginEdit(store, { source: 'bar', mode: 'edit' })}
          onChange={(event) => setEditText(store, event.target.value, event.target.selectionStart ?? 0, event.target.selectionEnd ?? 0)} />
      </div>
    </div>
  )
}
