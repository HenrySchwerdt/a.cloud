import type { EngineSession } from '../engine/session'
import { runCommand } from '../model/run'
import { isPaletteKey, resolveKey, type KeyLike } from './keyboard'

export type ClipboardPayload = { text: string; html: string | null }

const NATIVE = new Set(['edit.copy', 'edit.cut', 'edit.paste', 'edit.pasteText'])

export type KeyOutcome = 'handled' | 'palette' | 'ignored'

export type InputOptions = { readOnly: () => boolean; apple: boolean }

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export class InputController {
  private composing = false
  private preeditText = ''
  private listeners = new Set<() => void>()

  constructor(private session: EngineSession, private options: InputOptions) {}

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  preedit = (): string => this.preeditText

  isComposing(): boolean {
    return this.composing
  }

  keyDown(event: KeyLike & { isComposing?: boolean; keyCode?: number }): KeyOutcome {
    if (this.composing || event.isComposing || event.keyCode === 229) return 'ignored'
    if (isPaletteKey(event)) return 'palette'
    const found = resolveKey(this.session, event, this.options.apple)
    if (!found || NATIVE.has(found.id)) return 'ignored'
    const spec = this.session.commands().find((command) => command.id === found.id)
    if (this.options.readOnly() && spec?.replayable) return 'handled'
    runCommand(this.session, found.id, found.params)
    return 'handled'
  }

  text(value: string): void {
    if (value && !this.options.readOnly()) this.session.run('text.insert', { text: value })
  }

  input(value: string): void {
    if (!this.composing) this.text(value)
  }

  beforeInput(inputType: string): boolean {
    if (this.composing || this.options.readOnly()) return false
    if (inputType === 'deleteContentBackward') return this.session.run('text.backspace', {})
    if (inputType === 'deleteContentForward') return this.session.run('text.delete', {})
    if (inputType === 'insertParagraph') return this.session.run('text.newParagraph', {})
    return false
  }

  compositionStart(): void {
    this.composing = true
    this.setPreedit('')
  }

  compositionUpdate(data: string): void {
    this.setPreedit(data)
  }

  compositionEnd(data: string): void {
    this.composing = false
    this.setPreedit('')
    this.text(data)
  }

  copy(): ClipboardPayload | null {
    if (!this.session.run('edit.copy', {}, 'remote')) return null
    const result = this.session.outcome()?.result
    const html = isRecord(result) && typeof result.html === 'string' ? result.html : null
    return { text: this.session.state().selectedText, html }
  }

  cut(): ClipboardPayload | null {
    const payload = this.copy()
    if (payload && !this.options.readOnly()) this.session.run('edit.cut', {})
    return payload
  }

  paste(payload: ClipboardPayload): boolean {
    if (this.options.readOnly() || (!payload.text && !payload.html)) return false
    return this.session.run('edit.paste', payload.html ? { html: payload.html, text: payload.text } : { text: payload.text })
  }

  private setPreedit(value: string): void {
    this.preeditText = value
    for (const listener of this.listeners) listener()
  }
}
