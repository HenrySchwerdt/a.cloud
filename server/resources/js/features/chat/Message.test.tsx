import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, test } from 'vitest'
import { ChatContext, type MessageContext } from './context'
import { messageOf, memberOf, reactionOf } from './fixtures'
import { MessageGroupView } from './Message'
import { menuEntries } from './MessageActions'
import { chatTranslator } from './messages'

const t = chatTranslator('en')
const context: MessageContext = { t, roomId: '!room', members: [memberOf('Anna Weber', 'anna')], canSend: true, threadRoot: null, onReply: () => undefined, onEdit: () => undefined }

function group(messages: ReturnType<typeof messageOf>[]) {
  const first = messages[0] ?? messageOf()
  return { kind: 'group' as const, key: 'g', sender: first.sender, senderName: first.senderName, own: first.own, at: first.at, messages }
}

function render(messages: ReturnType<typeof messageOf>[], canSend = true): string {
  return renderToStaticMarkup(
    <ChatContext value={{ ...context, canSend }}>
      <MessageGroupView group={group(messages)} />
    </ChatContext>,
  )
}

describe('Message', () => {
  test('own messages offer edit and delete, other people messages do not', () => {
    const labels = { edit: 'Edit', remove: 'Delete' }
    const run = { edit: () => undefined, remove: () => undefined }
    expect(menuEntries(messageOf({ own: true }), labels, run).map((entry) => entry.id)).toEqual(['edit', 'delete'])
    expect(menuEntries(messageOf({ own: false }), labels, run)).toEqual([])
    expect(menuEntries(messageOf({ own: true, kind: 'image' }), labels, run).map((entry) => entry.id)).toEqual(['delete'])
    expect(menuEntries(messageOf({ own: true, redacted: true }), labels, run)).toEqual([])
  })

  test('the hover toolbar has react, reply and thread buttons', () => {
    const html = render([messageOf()])
    expect(html).toContain('aria-label="Add reaction"')
    expect(html).toContain('aria-label="Reply"')
    expect(html).toContain('aria-label="Reply in thread"')
  })

  test('without send rights there is no toolbar', () => {
    expect(render([messageOf()], false)).not.toContain('role="toolbar"')
  })

  test('edited messages are marked, deleted ones are replaced by a notice', () => {
    expect(render([messageOf({ edited: true })])).toContain('(edited)')
    const gone = render([messageOf({ redacted: true, body: 'secret' })])
    expect(gone).toContain('This message was deleted.')
    expect(gone).not.toContain('secret')
  })

  test('reactions show as pressed toggles with counts and a reply count opens the thread', () => {
    const html = render([messageOf({ reactions: [reactionOf('👍', 2, true, ['Anna'])], threadReplies: 3 })])
    expect(html).toContain('aria-pressed="true"')
    expect(html).toContain('3 replies')
  })

  test('mentions of you are highlighted and links stay safe', () => {
    const html = render([messageOf({ body: 'Hi @Anna Weber https://example.test', mentionsMe: true })])
    expect(html).toContain('data-mention="true"')
    expect(html).toContain('rel="noopener noreferrer"')
  })

  test('encrypted messages show a lock instead of text', () => {
    expect(render([messageOf({ encrypted: true, body: '' })])).toContain('End-to-end encrypted')
  })

  test('only the first message of a group shows the sender', () => {
    const html = render([messageOf({ senderName: 'Anna Weber' }), messageOf({ senderName: 'Anna Weber' })])
    expect(html.match(/<time/g)).toHaveLength(1)
  })
})
