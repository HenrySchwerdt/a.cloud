import { useState, useSyncExternalStore, type ReactNode } from 'react'
import Box from '@mui/material/Box'
import { InputSuggestions } from '@/ui/kit/InputSuggestions'
import { useLoadOnChange } from '@/ui/hooks/useLoadOnChange'
import { insertText, setStyle, STYLE_CHOICES, toggleList, toggle, type DocsEngine } from '@/features/office'
import { triggerKey, triggerOf } from './triggers'

export type Pick = { id: string; label: string; text: string; href?: string }

export type Source = {
  commandLabels: Record<'h1' | 'h2' | 'bullets' | 'numbers' | 'checks' | 'bold' | 'mention' | 'issue', string>
  list: string
  people: (query: string) => Promise<readonly Pick[]>
  issues: (query: string) => Promise<readonly Pick[]>
}

type Command = { id: keyof Source['commandLabels']; run: (engine: DocsEngine) => void }

function heading(engine: DocsEngine, index: number): void {
  const choice = STYLE_CHOICES[index]
  if (choice) engine.exec(setStyle(choice.style, engine.resolver))
}

const COMMANDS: readonly Command[] = [
  { id: 'h1', run: (e) => heading(e, 3) },
  { id: 'h2', run: (e) => heading(e, 4) },
  { id: 'bullets', run: (e) => e.exec(toggleList('bullet')) },
  { id: 'numbers', run: (e) => e.exec(toggleList('ordered')) },
  { id: 'checks', run: (e) => e.exec(toggleList('check')) },
  { id: 'bold', run: (e) => e.exec(toggle('bold')) },
  { id: 'mention', run: (e) => e.exec(insertText('@')) },
  { id: 'issue', run: (e) => e.exec(insertText('#')) },
]

function anchorOf(engine: DocsEngine, host: HTMLElement | null): { left: number; top: number } {
  const view = engine.getView()
  if (!view || !host) return { left: 0, top: 0 }
  const caret = view.coordsAtPos(view.state.selection.from)
  const box = host.getBoundingClientRect()
  return { left: caret.left - box.left, top: caret.bottom - box.top }
}

export function Suggestions({ engine, source, children }: { engine: DocsEngine; source: Source; children: ReactNode }) {
  const key = useSyncExternalStore(engine.subscribe, () => triggerKey(engine.getState()), () => '')
  const [box, setBox] = useState<{ loaded: { key: string; items: readonly Pick[] }; chosen: { key: string; index: number } }>({ loaded: { key: '', items: [] }, chosen: { key: '', index: 0 } })
  const { loaded, chosen } = box
  const [els, setEls] = useState<{ host: HTMLElement | null; anchor: HTMLElement | null }>({ host: null, anchor: null })
  const { host, anchor: anchorEl } = els
  const trigger = triggerOf(engine.getState())
  useLoadOnChange(key, () => {
    const current = triggerOf(engine.getState())
    if (!current || current.char === '/') return
    const load = current.char === '@' ? source.people : source.issues
    void load(current.query).then((items) => setBox((state) => ({ ...state, loaded: { key, items } })))
  })
  const commands: readonly Pick[] = COMMANDS.filter((c) => source.commandLabels[c.id].toLowerCase().includes((trigger?.query ?? '').toLowerCase())).map((c) => ({ id: c.id, label: source.commandLabels[c.id], text: '' }))
  const items: readonly Pick[] = !trigger ? [] : trigger.char === '/' ? commands : loaded.key === key ? loaded.items : []
  const active = chosen.key === key ? Math.min(chosen.index, Math.max(0, items.length - 1)) : 0
  const pick = (index: number) => {
    const item = items[index]
    if (!item || !trigger) return
    const end = engine.getState().selection.from
    const start = end - trigger.query.length - 1
    engine.exec((state, dispatch) => {
      dispatch?.(state.tr.delete(start, end))
      return true
    })
    const command = COMMANDS.find((c) => c.id === item.id)
    if (trigger.char === '/' && command) command.run(engine)
    else {
      engine.exec(insertText(`${item.text} `))
      if (item.href) {
        const to = engine.getState().selection.from - 1
        engine.exec((state, dispatch) => {
          const type = state.schema.marks.link
          if (type && dispatch) dispatch(state.tr.addMark(start, to, type.create({ href: item.href, title: null })))
          return true
        })
      }
    }
  }
  const position = anchorOf(engine, host)
  return (
    <Box
      ref={(element: HTMLElement | null) => setEls((state) => ({ ...state, host: element }))}
      onKeyDownCapture={(event) => {
        if (items.length === 0) return
        const move = (delta: number) => {
          event.preventDefault()
          event.stopPropagation()
          setBox({ ...box, chosen: { key, index: (active + delta + items.length) % items.length } })
        }
        if (event.key === 'ArrowDown') move(1)
        else if (event.key === 'ArrowUp') move(-1)
        else if (event.key === 'Enter' || event.key === 'Tab') {
          event.preventDefault()
          event.stopPropagation()
          pick(active)
        }
      }}
      sx={{ position: 'relative' }}
    >
      {children}
      <Box ref={(element: HTMLElement | null) => setEls((state) => ({ ...state, anchor: element }))} sx={{ position: 'absolute', left: position.left, top: position.top, width: 1, height: 1, pointerEvents: 'none' }} />
      <InputSuggestions anchor={items.length > 0 ? anchorEl : null} label={source.list} id="rich-suggestions" active={active} onPick={pick} options={items.map((item) => ({ id: item.id, label: item.label }))} />
    </Box>
  )
}
