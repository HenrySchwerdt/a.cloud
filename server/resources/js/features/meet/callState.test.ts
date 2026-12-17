import { describe, expect, test } from 'vitest'
import { CALL_START, callReducer } from './callState'

describe('call state', () => {
  test('opening a panel closes the other one and the layout stays', () => {
    const chat = callReducer(CALL_START, { type: 'overlay', overlay: 'chat' })
    const people = callReducer(chat, { type: 'overlay', overlay: 'people' })
    expect(people.overlay).toBe('people')
    expect(callReducer(people, { type: 'layout', layout: 'speaker' })).toMatchObject({ overlay: 'people', layout: 'speaker' })
  })

  test('the number of seen chat messages is remembered when the chat is opened', () => {
    expect(callReducer(CALL_START, { type: 'seen', seen: 7 }).seen).toBe(7)
  })
})
