import { beforeEach, describe, expect, test } from 'vitest'
import type { EngineSession } from '../engine/session'
import { openCorpus, wasmBuilt } from '../testing/realEngine'
import { InputController } from './inputController'
import { PointerController } from './pointerController'

const key = (name: string, extra: Partial<{ ctrlKey: boolean; shiftKey: boolean; altKey: boolean; metaKey: boolean }> = {}) => ({ key: name, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, ...extra })

describe.skipIf(!wasmBuilt)('input on the real document engine', () => {
  let session: EngineSession
  let input: InputController
  beforeEach(async () => {
    session = await openCorpus()
    input = new InputController(session, { readOnly: () => false, apple: false })
  })

  test('typed text lands in the document and counts as words', () => {
    const words = session.state().words
    input.input('alpha beta ')
    expect(session.state().words).toBe(words + 2)
    expect(session.state().dirty).toBe(true)
  })

  test('enter, backspace and arrows run the commands the engine lists for those shortcuts', () => {
    input.input('xy')
    expect(input.keyDown(key('Backspace'))).toBe('handled')
    const paragraphs = session.state().undoDepth
    expect(input.keyDown(key('Enter'))).toBe('handled')
    expect(session.state().undoDepth).toBeGreaterThanOrEqual(paragraphs)
    expect(input.keyDown(key('ArrowLeft', { shiftKey: true }))).toBe('handled')
    expect(session.state().selectedText.length).toBeGreaterThan(0)
  })

  test('IME: nothing reaches the engine until the composition ends, then the committed text is inserted once', () => {
    const words = session.state().words
    input.compositionStart()
    input.compositionUpdate('にほ')
    input.input('にほ')
    expect(input.preedit()).toBe('にほ')
    expect(session.state().words).toBe(words)
    expect(input.keyDown({ ...key('Enter'), isComposing: true })).toBe('ignored')
    input.compositionEnd('日本')
    expect(input.preedit()).toBe('')
    input.input('')
    expect(session.state().selectedText).toBe('')
    expect(session.state().undoDepth).toBe(1)
  })

  test('shortcuts: bold from the keyboard changes the formatting, undo and redo walk the history', () => {
    input.input('word')
    session.run('select.all', {})
    expect(input.keyDown(key('b', { ctrlKey: true }))).toBe('handled')
    expect(session.state().undoDepth).toBeGreaterThan(1)
    expect(input.keyDown(key('z', { ctrlKey: true }))).toBe('handled')
    expect(session.state().canRedo).toBe(true)
    expect(input.keyDown(key('y', { ctrlKey: true }))).toBe('handled')
    expect(session.state().canRedo).toBe(false)
  })

  test('clipboard shortcuts are left to the browser so that it fires copy, cut and paste events', () => {
    expect(input.keyDown(key('c', { ctrlKey: true }))).toBe('ignored')
    expect(input.keyDown(key('x', { ctrlKey: true }))).toBe('ignored')
    expect(input.keyDown(key('v', { ctrlKey: true }))).toBe('ignored')
  })

  test('mod+k asks for the palette and is not a command', () => {
    expect(input.keyDown(key('k', { ctrlKey: true }))).toBe('palette')
  })

  test('copy gives text and html, cut removes what was typed, paste inserts text and html', () => {
    session.run('select.all', {})
    const copied = input.copy()
    expect(copied?.text.length).toBeGreaterThan(20)
    expect(copied?.html).toContain('<')
    session.run('caret.docStart', {})
    input.input('cutme')
    session.run('caret.home', { extend: true })
    expect(input.cut()?.text).toBe('cutme')
    session.run('caret.docStart', {})
    session.run('caret.end', { extend: true })
    expect(session.state().selectedText).not.toContain('cutme')
    expect(input.paste({ text: 'first\nsecond', html: '<p>first</p><p>second</p>' })).toBe(true)
    session.run('select.all', {})
    expect(session.state().selectedText).toContain('second')
    expect(input.paste({ text: 'plain words here', html: null })).toBe(true)
  })

  test('a read-only editor refuses typing, cutting and pasting but still copies', () => {
    const locked = new InputController(session, { readOnly: () => true, apple: false })
    const words = session.state().words
    locked.input('nope')
    locked.paste({ text: 'nope', html: null })
    session.run('select.all', {})
    expect(locked.copy()?.text.length).toBeGreaterThan(0)
    locked.cut()
    expect(session.state().words).toBe(words)
  })
})

describe.skipIf(!wasmBuilt)('pointer selection on the real document engine', () => {
  test('click places the caret, double click selects a word, triple click a paragraph, drag extends', async () => {
    const session = await openCorpus()
    const pointer = new PointerController(session, (run) => {
      run()
      return () => undefined
    })
    const at = { page: 0, x: 100, y: 100 }
    pointer.down(at, { shift: false, detail: 1 })
    expect(session.state().selectedText).toBe('')
    pointer.up()
    pointer.down(at, { shift: false, detail: 2 })
    pointer.up()
    const word = session.state().selectedText
    expect(word.length).toBeGreaterThan(0)
    expect(word.trim()).not.toContain(' ')
    pointer.down(at, { shift: false, detail: 3 })
    pointer.up()
    expect(session.state().selectedText.length).toBeGreaterThanOrEqual(word.length)
    pointer.down({ page: 0, x: 60, y: 100 }, { shift: false, detail: 1 })
    pointer.move({ page: 0, x: 300, y: 100 })
    pointer.up()
    expect(session.state().selectedText.length).toBeGreaterThan(3)
    expect(session.view().selection.length).toBeGreaterThan(0)
  })
})
