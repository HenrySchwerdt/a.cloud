import { useState } from 'react'
import { FunctionHints } from './FunctionHints'
import Box from '@mui/material/Box'
import { InlineInput } from '@/ui/kit'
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
    <Box ref={setAnchor} sx={{ display: 'flex', alignItems: 'center', height: 28, flex: 'none', bgcolor: '#ffffff', borderBottom: '1px solid #e1e3e1', pl: '6px' }}>
      <FunctionHints store={store} anchor={anchor} source="bar" />
      <Box sx={{ width: 96, flex: 'none' }}>
        <InlineInput label={t('office.sheet.nameBox')} value={draft ?? label} variant="plain" width="100%" height={24} selectOnFocus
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
      </Box>
      <Box role="separator" aria-orientation="vertical" sx={{ width: '1px', height: 18, mx: 1, bgcolor: '#c7c7c7' }} />
      <Box component="span" aria-hidden sx={{ width: 28, flex: 'none', textAlign: 'center', fontStyle: 'italic', fontFamily: 'Georgia, "Times New Roman", serif', fontSize: 15, color: '#5f6368' }}>fx</Box>
      <Box sx={{ position: 'relative', flex: 1, minWidth: 0, fontFamily: 'Arial, "Liberation Sans", sans-serif', fontSize: 13.33, lineHeight: '20px',
        '& textarea': { color: formula ? 'transparent' : '#000000', caretColor: '#000000', p: '0 4px', fontFamily: 'inherit', fontSize: 'inherit', lineHeight: 'inherit', overflow: 'hidden' },
        '& .MuiInputBase-root': { p: 0, border: 0, minHeight: 0, borderRadius: 0, boxShadow: 'none', fontSize: 'inherit', '&:hover': { border: 0 }, '&.Mui-focused': { border: 0, boxShadow: 'none' } } }}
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
        {formula && (
          <Box aria-hidden sx={{ position: 'absolute', inset: 0, p: '0 4px', whiteSpace: 'pre-wrap', overflow: 'hidden', pointerEvents: 'none' }}>{coloredText(shown)}</Box>
        )}
        <InlineInput multiline variant="plain" label={t('office.sheet.formula')} width="100%" height={0} readOnly={!writable} value={shown}
          onFocus={() => beginEdit(store, { source: 'bar', mode: 'edit' })}
          onChange={(event) => setEditText(store, event.target.value, event.target.selectionStart ?? 0, event.target.selectionEnd ?? 0)} />
      </Box>
    </Box>
  )
}
