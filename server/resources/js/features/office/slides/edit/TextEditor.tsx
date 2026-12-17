import { useRef } from 'react'
import type { Placeholder, PresentationModel, SlideLayout, TextBody } from '@/types/api'
import type { TextBoxApi } from '@/ui/hooks/textBox/types'
import type { TextEditorApi } from '../engine/state'
import { useTextBox } from '@/ui/hooks/textBox/useTextBox'
import { anchorJustify, defaultsFor, hexOf } from '../render/style'
import { describe } from './describe'
import { fromParsed } from './fromParsed'

type Props = {
  shapeId: string
  body: TextBody
  placeholder: Placeholder | null
  layout?: SlideLayout | undefined
  scale: number
  theme: PresentationModel['theme']
  color: string
  onCommit: (body: TextBody) => void
  onExit: () => void
  onApi: (api: TextEditorApi | null) => void
  onInput: () => void
  selectAll?: boolean
}

const KEEP = '[data-slot="toolbar-button"],[role="menu"],[role="menuitem"],[role="dialog"],[data-slot="popover-content"],[data-radix-popper-content-wrapper],[role="toolbar"]'

export function TextEditor({ shapeId, body, placeholder, layout, scale, theme, color, onCommit, onExit, onApi, onInput, selectAll = false }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const defaults = defaultsFor(placeholder, theme, layout)
  const api = useRef<TextBoxApi | null>(null)
  useTextBox(ref, `${shapeId}:${scale}`, {
    paragraphs: describe(body, placeholder, scale, theme, layout),
    bulletMarker: '•',
    bulletSizePx: defaults.size(0) * scale,
    selectAll,
    onChange: onInput,
    onApi: (next) => {
      api.current = next
      onApi(next ? handleOf(next, scale, commit) : null)
    },
  })
  function commit() {
    const parsed = api.current?.read()
    if (!parsed) return
    const next = fromParsed(parsed, scale, body)
    if (JSON.stringify(next) !== JSON.stringify(body)) onCommit(next)
  }
  return (
    <div
      ref={ref}
      contentEditable
      suppressContentEditableWarning
      role="textbox"
      aria-multiline="true"
      tabIndex={0}
      data-commit=""
      className="flex size-full cursor-text flex-col overflow-hidden outline-none ring-1 ring-primary"
      style={{ justifyContent: anchorJustify(body.anchor, defaults), padding: `${3.6 * scale}px ${7.2 * scale}px`, color: hexOf(color), fontFamily: theme.minorFont }}
      onInput={onInput}
      onKeyDown={(event) => {
        event.stopPropagation()
        if (event.key !== 'Escape') return
        commit()
        onExit()
      }}
      onBlur={(event) => {
        const next = event.relatedTarget
        if (next instanceof Element && next.closest(KEEP)) return
        commit()
        onExit()
      }}
    />
  )
}

function handleOf(api: TextBoxApi, scale: number, commit: () => void): TextEditorApi {
  return {
    command: api.command,
    setAlign: api.setAlign,
    toggleBullets: api.toggleBullets,
    state: api.state,
    focus: api.focus,
    commit,
    setSize: (points) => api.setSizePx(points * scale),
    size: () => {
      const px = api.sizePx()
      return px === null ? null : Math.round((px / scale) * 10) / 10
    },
  }
}
