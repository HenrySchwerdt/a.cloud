import { useRef, type ClipboardEvent, type CompositionEvent, type FormEvent, type KeyboardEvent } from 'react'
import { NAVIGATION, normalizeShortcut } from './engine/commands'
import type { EngineSession } from './engine/session'

export type EditorInput = {
  onKeyDown: (event: KeyboardEvent<HTMLTextAreaElement>) => void
  onInput: (event: FormEvent<HTMLTextAreaElement>) => void
  onCompositionStart: () => void
  onCompositionEnd: (event: CompositionEvent<HTMLTextAreaElement>) => void
  onPaste: (event: ClipboardEvent<HTMLTextAreaElement>) => void
  onCopy: (event: ClipboardEvent<HTMLTextAreaElement>) => void
  onCut: (event: ClipboardEvent<HTMLTextAreaElement>) => void
}

function commandFor(session: EngineSession, event: KeyboardEvent): { id: string; params: Record<string, unknown> } | null {
  const shortcut = normalizeShortcut(event.nativeEvent)
  const direct = session.commandForShortcut(shortcut)
  if (direct) return { id: direct, params: {} }
  const key = shortcut.replace('Shift+', '')
  const navigation = NAVIGATION.has(key.split('+').pop() ?? '')
  const extended = event.shiftKey && navigation ? session.commandForShortcut(key) : undefined
  return extended ? { id: extended, params: { extend: true } } : null
}

export function useEditorInput(session: EngineSession, readOnly: boolean): EditorInput {
  const composing = useRef(false)
  const clear = (target: HTMLTextAreaElement) => {
    target.value = ''
  }
  const insert = (text: string) => {
    if (text && !readOnly) session.run('text.insert', { text })
  }
  return {
    onKeyDown: (event) => {
      if (composing.current || event.nativeEvent.isComposing) return
      const found = commandFor(session, event)
      if (!found) return
      const spec = session.commands().find((command) => command.id === found.id)
      if (readOnly && spec?.replayable) return
      event.preventDefault()
      session.run(found.id, found.params)
    },
    onInput: (event) => {
      if (composing.current) return
      insert(event.currentTarget.value)
      clear(event.currentTarget)
    },
    onCompositionStart: () => {
      composing.current = true
    },
    onCompositionEnd: (event) => {
      composing.current = false
      insert(event.data)
      clear(event.currentTarget)
    },
    onPaste: (event) => {
      event.preventDefault()
      insert(event.clipboardData.getData('text/plain'))
    },
    onCopy: (event) => {
      event.preventDefault()
      event.clipboardData.setData('text/plain', session.state().selectedText)
    },
    onCut: (event) => {
      event.preventDefault()
      event.clipboardData.setData('text/plain', session.state().selectedText)
      if (!readOnly) session.run('text.backspace', {})
    },
  }
}
