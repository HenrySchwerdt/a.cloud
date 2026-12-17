import { useRef, useState, type ClipboardEvent, type KeyboardEvent } from 'react'
import { copyText, readText } from '@/ui/hooks/clipboard'
import { later } from '@/ui/timers'
import { ContextMenu } from '@/ui/Menu'
import { useT } from '@/i18n'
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
import { PrintSheet } from './ui/PrintSheet'
import { ChartLayer } from './ui/ChartLayer'
import { CellDropdown } from './ui/CellDropdown'
import { FilterMenu } from './ui/FilterMenu'
import { FunctionHints } from './ui/FunctionHints'
import { CellEditor, coloredText, type EditorBox } from './ui/CellEditor'
import { useSheet } from './ui/useSheet'
import { gridEntries, selectForMenu } from './ui/gridMenu'
import type { Hit } from './grid/geometry'

const FALLBACK_MS = 150
const NATIVE_COMMANDS = new Set(['copy', 'cut', 'paste', 'pastePlain', 'selectAll'])

type Props = { store: SheetStore; commands: ReadonlyMap<string, BoundCommand> }

export function GridView({ store, commands }: Props) {
  const data = useSheet(store, (state) => state.data.get(state.activeId))
  const zoom = useSheet(store, (state) => state.zoom)
  const edit = useSheet(store, (state) => state.edit)
  const editingState = useSheet(store, (state) => (state.edit ? state : null))
  const t = useT()
  const [menuHit, setMenuHit] = useState<Hit | null>(null)
  useSheet(store, (state) => state.selection)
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
    <div
      ref={scrollerRef(store)}
      onScroll={(event) => store.setScroll(event.currentTarget.scrollLeft, event.currentTarget.scrollTop)}
      className="relative min-h-0 min-w-0 flex-1 overflow-auto overscroll-contain bg-background outline-none print:h-auto print:overflow-visible">
      <div className="sticky top-0 left-0 z-1 size-0 overflow-visible print:hidden">
        <AriaGrid store={store} />
        <ContextMenu entries={gridEntries(store, menuHit, t)} disabled={!store.state.writable}>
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
          onContextMenu={(event) => {
            const hit = pointerOf(store)?.hitAt(event) ?? null
            if (hit) selectForMenu(store, hit)
            setMenuHit(hit)
          }}
        />
        </ContextMenu>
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
        <ChartLayer store={store} />
        <CellDropdown store={store} />
        <FilterMenu store={store} />
        {edit?.source === 'bar' && box && (
          <div aria-hidden className="absolute z-3 border-2 border-primary bg-background px-1 py-0.5 font-sans whitespace-pre-wrap text-foreground" style={{ left: box.x, top: box.y, minWidth: box.width, minHeight: box.height, fontSize }}>
            {coloredText(edit.text)}
          </div>
        )}
      </div>
      <div className="print:hidden" style={{ width: spacerWidth, height: spacerHeight }} />
      <PrintSheet store={store} />
    </div>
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
