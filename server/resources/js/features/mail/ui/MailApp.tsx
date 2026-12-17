import { useRef } from 'react'
import { createPortal } from 'react-dom'
import type { MailListView, MailMessageView, MailRuleView, MailSenderView, MailSettingsView, MailThreadView, MailVacationView, MailboxView } from '@/types/api'
import { useFormat } from '@/i18n'
import { NAV_SLOT, useSlot } from '@/ui/hooks/slot'
import { focusFirst, useKeyMap } from '@/ui/hooks/useHotkeys'
import { blank, forward, fromDraft, reply, type ComposeWords } from '../model/compose'
import { go, mailUrl, neighbour, placeOf } from '../model/nav'
import { useMailT } from '../messages'
import { rowTarget, threadTargets, useMailActions } from '../state/actions'
import { openCompose, useCompose } from '../state/compose'
import { ComposeWindow } from './ComposeWindow'
import { ListPane } from './ListPane'
import { MailNav } from './MailNav'
import { NothingOpen, ReaderPane, type ReaderActions } from './ReaderPane'

type Props = { mailboxes: MailboxView[]; list: MailListView; thread: MailThreadView | null; senders: MailSenderView[]; settings: MailSettingsView; rules: MailRuleView[]; vacation: MailVacationView; labels: string[] }

function useWords(): { words: ComposeWords; when: (message: MailMessageView) => string } {
  const t = useMailT()
  const format = useFormat()
  const words: ComposeWords = {
    replyPrefix: t('mail.prefix.reply'),
    forwardPrefix: t('mail.prefix.forward'),
    wrote: (who, when) => t('mail.quote.wrote', { who, when }),
    forwarded: t('mail.forwarded'),
    labels: { from: t('mail.from'), date: t('mail.date'), subject: t('mail.subject'), to: t('mail.to') },
  }
  return { words, when: (message) => format.dateTime(message.sentAt) }
}

export function MailApp({ mailboxes, list, thread, senders, settings, rules, vacation, labels }: Props) {
  const navSlot = useSlot(NAV_SLOT)
  const compose = useCompose()
  const searchRef = useRef<HTMLInputElement>(null)
  const { words, when } = useWords()
  const open = thread?.threadId ?? null
  const actions = useMailActions(mailboxes, list, open)
  const place = placeOf(list)
  const last = thread?.messages[thread.messages.length - 1] ?? null
  const current = list.rows.find((row) => row.threadId === open) ?? null

  const targets = () => (thread ? threadTargets(thread.messages, list.folder) : [])
  const reader: ReaderActions = {
    reply: (message, all) => openCompose(reply(message, senders, all, words, when(message), settings.signature)),
    forward: (message) => openCompose(forward(message, senders, words, when(message), settings.signature)),
    edit: (message) => openCompose(fromDraft(message, senders)),
    star: (message) => void actions.flag([{ mailboxId: message.message.mailboxId, uids: [message.message.uid], threadId: null }], 'flagged', !message.flagged),
    unread: (message) => void actions.flag([{ mailboxId: message.message.mailboxId, uids: [message.message.uid], threadId: null }], 'seen', false),
    archive: () => void actions.move(targets(), actions.archiveTo),
    remove: () => void actions.move(targets(), actions.removal),
    junk: () => void actions.move(targets(), 'junk'),
    back: () => go(mailUrl(place)),
    inbox: actions.archiveTo === 'inbox',
    permanent: actions.removal === 'delete',
    labels,
    labelThread: (name, value) => void actions.label(targets(), name, value),
  }
  const step = (delta: number) => {
    const row = neighbour(list.rows, open, delta)
    if (row) void actions.open(row)
  }
  useKeyMap(
    {
      j: () => step(1),
      k: () => step(-1),
      c: () => senders.length > 0 && openCompose(blank(senders, settings.signature)),
      '/': () => void focusFirst('[role="search"] input'),
      e: () => thread && reader.archive(),
      '#': () => thread && reader.remove(),
      '!': () => thread && reader.junk(),
      r: () => last && reader.reply(last, false),
      a: () => last && reader.reply(last, true),
      f: () => last && reader.forward(last),
      s: () => current && void actions.flag([rowTarget(current, list.folder)], 'flagged', !current.flagged),
      u: () => reader.back(),
    },
    !compose,
  )
  return (
    <>
      {navSlot ? createPortal(<MailNav mailboxes={mailboxes} folder={list.folder} onCompose={() => openCompose(blank(senders, settings.signature))} canCompose={senders.length > 0} settings={settings} rules={rules} vacation={vacation} labels={labels} />, navSlot) : null}
      <div className="flex h-full min-h-0">
        <ListPane mailboxes={mailboxes} list={list} openThread={open} actions={actions} searchRef={searchRef} hideOnPhone={thread !== null} />
        {thread ? <ReaderPane thread={thread} actions={reader} /> : <NothingOpen />}
      </div>
      {compose ? <ComposeWindow key={compose.init.id} init={compose.init} senders={senders} large={compose.large} minimized={compose.minimized} /> : null}
    </>
  )
}
