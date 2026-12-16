import type { ClipboardEvent, KeyboardEvent, ReactNode, SyntheticEvent } from 'react'
import Box from '@mui/material/Box'
import type { SxProps, Theme } from '@mui/material/styles'
import { InlineInput } from '@/ui/kit'
import { useT } from '@/i18n'
import { formulaRefs } from '../engine/refColors'
import type { EditState } from '../engine/state'

export type EditorBox = { x: number; y: number; width: number; height: number } | null

type Props = {
  edit: EditState | null
  box: EditorBox
  onChange: (text: string, selStart: number, selEnd: number) => void
  onSelect: (selStart: number, selEnd: number) => void
  onKeyDown: (event: KeyboardEvent<HTMLElement>) => void
  onCopy: (event: ClipboardEvent<HTMLElement>) => void
  onCut: (event: ClipboardEvent<HTMLElement>) => void
  onPaste: (event: ClipboardEvent<HTMLElement>) => void
  focusRef: (element: HTMLElement | null) => void
  fontSize: number
}

export function coloredText(text: string): ReactNode {
  const refs = formulaRefs(text)
  const parts: ReactNode[] = []
  let at = 0
  refs.forEach((ref, index) => {
    if (ref.start > at) parts.push(text.slice(at, ref.start))
    parts.push(<span key={index} style={{ color: ref.color }}>{text.slice(ref.start, ref.end)}</span>)
    at = ref.end
  })
  parts.push(text.slice(at))
  return parts
}

export function CellEditor({ edit, box, onChange, onSelect, onKeyDown, onCopy, onCut, onPaste, focusRef, fontSize }: Props) {
  const t = useT()
  const editing = edit !== null && edit.source === 'cell' && box !== null
  const formula = editing && edit.text.startsWith('=')
  const sx: SxProps<Theme> = editing
    ? { position: 'absolute', left: box.x, top: box.y, minWidth: box.width, minHeight: box.height, maxWidth: 480, bgcolor: '#ffffff', border: '2px solid #0b57d0', boxShadow: '0 2px 6px 2px rgba(60,64,67,0.15)', zIndex: 3, display: 'flex', boxSizing: 'border-box' }
    : { position: 'absolute', left: 0, top: 0, width: 1, height: 1, opacity: 0, overflow: 'hidden', zIndex: 0 }
  return (
    <Box ref={focusRef} sx={sx} onKeyDown={onKeyDown} onCopy={onCopy} onCut={onCut} onPaste={onPaste} onSelect={(event: SyntheticEvent) => {
      const target = event.target
      if (target instanceof HTMLTextAreaElement) onSelect(target.selectionStart, target.selectionEnd)
    }}>
      <Box sx={{ position: 'relative', flex: 1, minWidth: 0, fontFamily: 'Arial, "Liberation Sans", sans-serif', fontSize, lineHeight: 1.25,
        '& textarea': { color: formula ? 'transparent' : '#000000', caretColor: '#000000', p: '1px 2px', fontFamily: 'inherit', fontSize: 'inherit', lineHeight: 'inherit', whiteSpace: 'pre-wrap', overflow: 'hidden' },
        '& .MuiInputBase-root': { p: 0, border: 0, minHeight: 0, borderRadius: 0, boxShadow: 'none', alignItems: 'flex-start', fontSize: 'inherit' } }}>
        {formula && (
          <Box aria-hidden sx={{ position: 'absolute', inset: 0, p: '1px 2px', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', pointerEvents: 'none', color: '#000000' }}>
            {coloredText(edit.text)}
          </Box>
        )}
        <InlineInput multiline variant="plain" label={t('sheets.cell.input')} width="100%" height={0} value={edit?.text ?? ''}
          onChange={(event) => onChange(event.target.value, event.target.selectionStart ?? event.target.value.length, event.target.selectionEnd ?? event.target.value.length)} />
      </Box>
    </Box>
  )
}
