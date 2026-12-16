import { expect, test } from 'vitest'
import { display, matches, type KeyPress } from './hotkeys'

type Modifiers = { metaKey?: boolean; ctrlKey?: boolean; altKey?: boolean; shiftKey?: boolean }

function press(key: string, modifiers: Modifiers = {}): KeyPress {
  return { key, metaKey: false, ctrlKey: false, altKey: false, ...modifiers }
}

test('mod matches command and control, a plain key matches only without modifiers', () => {
  expect(matches('mod+k', press('k', { metaKey: true }))).toBe(true)
  expect(matches('mod+k', press('K', { ctrlKey: true }))).toBe(true)
  expect(matches('mod+k', press('k'))).toBe(false)
  expect(matches('?', press('?', { shiftKey: true }))).toBe(true)
  expect(matches('?', press('?', { ctrlKey: true }))).toBe(false)
  expect(matches('g', press('g', { altKey: true }))).toBe(false)
})

test('shortcuts read as symbols on a Mac and as words elsewhere', () => {
  expect(display('mod+k', true)).toBe('⌘K')
  expect(display('mod+k', false)).toBe('Ctrl+K')
  expect(display('g f', false)).toBe('G then F')
})
