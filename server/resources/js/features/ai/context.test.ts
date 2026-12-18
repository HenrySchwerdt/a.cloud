import { describe, expect, test } from 'vitest'
import { detectAiContext } from './context'

describe('detectAiContext', () => {
  test('extracts open Office presentation file metadata', () => {
    const ctx = detectAiContext('/office/9003', {
      editor: { kind: 'presentation', file: { id: 9003, name: 'Pitch Deck 2027.pptx' } },
    })
    expect(ctx).toEqual({
      app: 'office',
      path: '/office/9003',
      title: 'Pitch Deck 2027.pptx',
      fileId: 9003,
      fileKind: 'presentation',
      roomId: null,
      threadId: null,
      pageId: null,
    })
  })

  test('extracts active Chat room and Mail thread metadata', () => {
    const chatCtx = detectAiContext('/chat/!r1:local', { chat: { room: { id: '!r1:local', name: 'Produkt & Design' } } })
    expect(chatCtx.app).toBe('chat')
    expect(chatCtx.roomId).toBe('!r1:local')
    expect(chatCtx.title).toBe('Produkt & Design')

    const mailCtx = detectAiContext('/mail', { thread: { threadId: 501, subject: 'Freigabe Q2' } })
    expect(mailCtx.app).toBe('mail')
    expect(mailCtx.threadId).toBe(501)
    expect(mailCtx.title).toBe('Freigabe Q2')
  })
})
