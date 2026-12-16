import { useRef, type ClipboardEvent, type KeyboardEvent } from 'react'
import Box from '@mui/material/Box'
import { copyText, readText } from '@/ui/hooks/clipboard'
import { later } from '@/ui/timers'
import type { BoundCommand } from '../commands/types'
import { findByShortcut } from '../commands/shortcuts'
import { cellRect, layoutOf, HEADER_H, HEADER_W } from './grid/geometry'
import { canvasRef, pointerOf, scrollerRef } from './grid/mount'
import { DEFAULT_FONT_PT, PT_TO_PX } from './grid/theme'
import { buildCopy, markCopied, pasteClipboard } from './engine/clipboard'
import { setEditCaret, setEditText, beginEdit } from './engine/editing'
import { editKeyDown, gridKeyDown } from './engine/keyboard'
import { cellIn } from './engine/read'
import type { SheetStore } from './engine/SheetStore'
import type { SheetsState } from './engine/state'
import { AriaGrid } from './ui/AriaGrid'
import { FunctionHints } from './ui/FunctionHints'
import { CellEditor, coloredText, type EditorBox } from './ui/CellEditor'
import { useSheet } from './ui/useSheet'

const FALLBACK_MS = 150
const NATIVE_COMMANDS = new Set(['copy', 'cut', 'paste', 'pastePlain', 'selectAll'])

type Props = { store: SheetStore; commands: ReadonlyMap<string, BoundCommand> }

export function GridView({ store, commands }: Props) {
  const data = useSheet(store, (state) => state.data.get(state.activeId))
  const zoom = useSheet(store, (state) => state.zoom)
  const edit = useSheet(store, (state) => state.edit)
  const editingState = useSheet(store, (state) => (state.edit ? state : null))
  const valuesOnly = useRef(false)
  const armed = useRef<(() => void) | null>(null)
  const disarm = () => {
    armed.current?.()
    armed.current = null
  }
  const armFallback = (key: string, shift: boolean) => {
    disarm()
    armed.current = later(() => {
      armed.current = null
      if (key === 'v') void readText().then((text) => { if (text) pasteClipboard(store, { html: '', text }, shift ? 'values' : 'all') })
      else {
        void copyText(buildCopy(store).text)
        markCopied(store, key === 'x')
      }
    }, FALLBACK_MS)
  }
  const spacerWidth = data ? zoom * (HEADER_W + data.cols.total(data.colCount)) : 0
  const spacerHeight = data ? zoom * (HEADER_H + data.rows.total(data.rowCount)) : 0
  const box = editingState ? editorBox(editingState) : null
  const styleIndex = edit ? cellIn(data, edit.pos.row, edit.pos.col)?.s : undefined
  const font = styleIndex === undefined || !editingState ? undefined : editingState.styles[styleIndex]?.font
  const fontSize = (font?.size ?? DEFAULT_FONT_PT) * PT_TO_PX * zoom

  const focus = () => store.focusGrid()
  const editorAnchor = edit ? store.editorElement : null

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const modKey = (event.metaKey || event.ctrlKey) && !store.state.edit ? event.key.toLowerCase() : ''
    if (modKey === 'v' || modKey === 'c' || modKey === 'x') armFallback(modKey, event.shiftKey)
    valuesOnly.current = (event.metaKey || event.ctrlKey) && event.shiftKey && event.key.toLowerCase() === 'v'
    if (event.nativeEvent.isComposing) return
    const result = store.state.edit ? editKeyDown(store, event) : gridKeyDown(store, event)
    if (result === 'handled') { event.preventDefault(); return }
    if (store.state.edit) return
    const command = findByShortcut(commands.values(), event)
    if (command && !NATIVE_COMMANDS.has(command.id) && command.enabled) {
      event.preventDefault()
      command.run()
    }
  }
  const onCopy = (event: ClipboardEvent<HTMLElement>) => copyOut(event, false)
  const onCut = (event: ClipboardEvent<HTMLElement>) => copyOut(event, true)
  const copyOut = (event: ClipboardEvent<HTMLElement>, cut: boolean) => {
    disarm()
    if (store.state.edit) return
    event.preventDefault()
    const copied = buildCopy(store)
    event.clipboardData.setData('text/plain', copied.text)
    event.clipboardData.setData('text/html', copied.html)
    markCopied(store, cut)
  }
  const onPaste = (event: ClipboardEvent<HTMLElement>) => {
    disarm()
    if (store.state.edit) return
    event.preventDefault()
    pasteClipboard(store, { html: event.clipboardData.getData('text/html'), text: event.clipboardData.getData('text/plain') }, valuesOnly.current ? 'values' : 'all')
    valuesOnly.current = false
  }

  return (
    <Box
      ref={scrollerRef(store)}
      onScroll={(event) => store.setScroll(event.currentTarget.scrollLeft, event.currentTarget.scrollTop)}
      sx={{ flex: 1, minHeight: 0, minWidth: 0, overflow: 'auto', position: 'relative', bgcolor: '#ffffff', outline: 'none', overscrollBehavior: 'contain' }}>
      <Box sx={{ position: 'sticky', top: 0, left: 0, width: 0, height: 0, overflow: 'visible', zIndex: 1 }}>
        <AriaGrid store={store} />
        <canvas
          ref={canvasRef(store)}
          aria-hidden
          style={{ position: 'absolute', top: 0, left: 0, touchAction: 'none' }}
          onPointerDown={(event) => {
            if (!pointerOf(store)?.down(event.nativeEvent)) return
            event.preventDefault()
            event.currentTarget.setPointerCapture(event.pointerId)
            focus()
          }}
          onPointerMove={(event) => {
            if (event.buttons === 0) event.currentTarget.style.cursor = pointerOf(store)?.hover(event) ?? 'default'
            else pointerOf(store)?.move(event)
          }}
          onPointerUp={() => pointerOf(store)?.up()}
          onPointerCancel={() => pointerOf(store)?.up()}
          onDoubleClick={(event) => pointerOf(store)?.doubleClick(event)}
        />
        <CellEditor edit={edit} box={box} focusRef={(element) => store.registerEditor(element)} fontSize={fontSize}
          onChange={(text, start, end) => {
            if (store.state.edit) setEditText(store, text, start, end)
            else {
              beginEdit(store, { source: 'cell', mode: 'enter', text })
              setEditCaret(store, start, end)
            }
          }}
          onSelect={(start, end) => setEditCaret(store, start, end)}
          onKeyDown={onKeyDown} onCopy={onCopy} onCut={onCut} onPaste={onPaste} />
        <FunctionHints store={store} anchor={editorAnchor} source="cell" />
        {edit?.source === 'bar' && box && (
          <Box aria-hidden sx={{ position: 'absolute', left: box.x, top: box.y, minWidth: box.width, minHeight: box.height, bgcolor: '#ffffff', border: '2px solid #0b57d0', boxSizing: 'border-box', fontSize, p: '1px 2px', whiteSpace: 'pre-wrap', fontFamily: 'Arial, sans-serif', zIndex: 3 }}>
            {coloredText(edit.text)}
          </Box>
        )}
      </Box>
      <Box sx={{ width: spacerWidth, height: spacerHeight }} />
    </Box>
  )
}

function editorBox(state: SheetsState): EditorBox {
  const data = state.data.get(state.activeId)
  const edit = state.edit
  if (!data || !edit) return null
  const rect = cellRect(layoutOf(state, data), edit.pos.row, edit.pos.col)
  if (!rect) return null
  return { x: rect.x * state.zoom, y: rect.y * state.zoom, width: rect.width * state.zoom, height: rect.height * state.zoom }
}
