import type { ClipboardEvent, KeyboardEvent, ReactNode, SyntheticEvent } from 'react'
import type { CSSProperties } from 'react'
import { GhostEditor } from '@/ui/GhostEditor'
import { cn } from '@/ui/shadcn/utils'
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

const FONT = 'Arial, "Liberation Sans", sans-serif'

export function CellEditor({ edit, box, onChange, onSelect, onKeyDown, onCopy, onCut, onPaste, focusRef, fontSize }: Props) {
  const t = useT()
  const editing = edit !== null && edit.source === 'cell' && box !== null
  const formula = editing && edit.text.startsWith('=')
  const placed: CSSProperties = editing ? { left: box.x, top: box.y, minWidth: box.width, minHeight: box.height, fontFamily: FONT, fontSize } : {}
  return (
    <div
      ref={focusRef}
      className={cn('absolute', editing ? 'z-3 flex max-w-120 border-2 border-primary bg-background leading-tight shadow-md' : 'top-0 left-0 z-0 size-px overflow-hidden opacity-0')}
      style={placed}
      onKeyDown={onKeyDown}
      onCopy={onCopy}
      onCut={onCut}
      onPaste={onPaste}
      onSelect={(event: SyntheticEvent) => {
        const target = event.target
        if (target instanceof HTMLTextAreaElement) onSelect(target.selectionStart, target.selectionEnd)
      }}
    >
      <GhostEditor
        label={t('sheets.cell.input')}
        value={edit?.text ?? ''}
        overlay={formula ? coloredText(edit.text) : undefined}
        onChange={(event) => onChange(event.target.value, event.target.selectionStart ?? event.target.value.length, event.target.selectionEnd ?? event.target.value.length)}
      />
    </div>
  )
}
