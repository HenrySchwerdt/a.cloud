import { describe, expect, test } from 'vitest'
import { composerReducer, initialComposer } from './composerState'
import { isEmptyRoom, isOpeningOtherRoom, roomOfPath, streamLabelKey } from './visit'

describe('pending visits', () => {
  test('the room id is read from a chat path and non-room paths give none', () => {
    expect(roomOfPath('/chat/!abc%3Adef')).toBe('!abc:def')
    expect(roomOfPath('/chat/rooms')).toBeNull()
    expect(roomOfPath('/files/1')).toBeNull()
  })

  test('only a visit to another room shows the loading state', () => {
    expect(isOpeningOtherRoom('/chat/!b', '!a')).toBe(true)
    expect(isOpeningOtherRoom('/chat/!a', '!a')).toBe(false)
    expect(isOpeningOtherRoom(null, '!a')).toBe(false)
    expect(isOpeningOtherRoom('/chat', '!a')).toBe(true)
  })

  test('a room with only membership events is empty and the stream label shows only while closed', () => {
    expect(isEmptyRoom([{ kind: 'state' }, { kind: 'state' }])).toBe(true)
    expect(isEmptyRoom([{ kind: 'state' }, { kind: 'text' }])).toBe(false)
    expect(streamLabelKey(true)).toBeNull()
    expect(streamLabelKey(false)).toBe('chat.reconnecting')
  })
})

describe('composer failures', () => {
  test('a failed send keeps the text and marks the draft until you type again', () => {
    const typed = composerReducer(initialComposer(''), { type: 'type', text: 'hello', caret: 5 })
    const failed = composerReducer(typed, { type: 'sendFailed' })
    expect(failed).toMatchObject({ text: 'hello', sendFailed: true })
    expect(composerReducer(failed, { type: 'type', text: 'hello!', caret: 6 }).sendFailed).toBe(false)
  })

  test('an upload goes through progress to done, or to failed and can be removed', () => {
    const file = new File(['x'], 'a.txt')
    const started = composerReducer(initialComposer(''), { type: 'uploading', file })
    expect(composerReducer(started, { type: 'progress', percent: 40 }).upload).toMatchObject({ status: 'uploading', percent: 40 })
    const failed = composerReducer(started, { type: 'uploadFailed' })
    expect(failed.upload.status).toBe('failed')
    expect(composerReducer(failed, { type: 'uploadRemoved' }).upload.status).toBe('idle')
  })
})
