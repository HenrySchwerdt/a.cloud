import { useState } from 'react'
import type { MailMessageView, MailPerson } from '@/types/api'
import { useFormat } from '@/i18n'
import { Avatar } from '@/ui/Avatar'
import { Button, IconButton } from '@/ui/Button'
import { Menu } from '@/ui/Menu'
import { openInTab } from '@/ui/hooks/openTab'
import { RowButton } from '@/ui/kit'
import { displayName, personText } from '../model/compose'
import { useMailT } from '../messages'
import { Attachments } from './Attachments'
import { HtmlFrame } from './HtmlFrame'
import { DownloadIcon, FileCodeIcon, PrinterIcon, ForwardIcon, ImageIcon, MailOpenIcon, MoreHorizontalIcon, PencilIcon, ReplyAllIcon, ReplyIcon, StarIcon } from 'lucide-react'

export type CardActions = {
  reply: (message: MailMessageView, all: boolean) => void
  forward: (message: MailMessageView) => void
  edit: (message: MailMessageView) => void
  star: (message: MailMessageView) => void
  unread: (message: MailMessageView) => void
}

function recipients(people: MailPerson[], limit: number): string {
  const shown = people.slice(0, limit).map(displayName).join(', ')
  return people.length > limit ? `${shown} +${people.length - limit}` : shown
}

function Body({ message }: { message: MailMessageView }) {
  const t = useMailT()
  const [images, setImages] = useState(false)
  if (!message.hasHtml) return <p className="text-base whitespace-pre-wrap break-words">{message.text}</p>
  return (
    <div className="flex flex-col gap-2">
      {message.hasRemoteContent && !images ? (
        <div className="flex items-center gap-2 rounded-md border border-border bg-muted px-3 py-1.5 text-sm text-muted-foreground">
          <ImageIcon className="size-4 shrink-0" />
          <span className="flex-1">{t('mail.images.blocked')}</span>
          <Button compact variant="outlined" onClick={() => setImages(true)}>
            {t('mail.images.show')}
          </Button>
        </div>
      ) : null}
      <HtmlFrame message={message.message} images={images} title={message.subject} />
    </div>
  )
}

export function MessageCard({ message, open, onToggle, actions }: { message: MailMessageView; open: boolean; onToggle: () => void; actions: CardActions }) {
  const t = useMailT()
  const format = useFormat()
  const sender = displayName(message.from)
  const { mailboxId, uid } = message.message
  return (
    <article aria-label={sender} className="flex flex-col gap-3 border-b border-border px-6 py-4 last:border-b-0">
      <header className="flex items-start gap-3">
        <Avatar name={sender} size={32} />
        <RowButton className="h-auto min-w-0 flex-1 flex-col items-stretch gap-0 py-0.5" onClick={onToggle} aria-expanded={open}>
          <span className="flex w-full items-baseline gap-2">
            <span className="truncate font-semibold">{sender}</span>
            {message.draft ? <span className="text-sm text-destructive">{t('mail.draft')}</span> : null}
            <span className="ml-auto shrink-0 text-sm text-subtle">{format.dateTime(message.sentAt)}</span>
          </span>
          <span className="w-full truncate text-sm text-muted-foreground">{open ? `${t('mail.to')} ${recipients([...message.to, ...message.cc], 4)}` : message.text.slice(0, 140)}</span>
        </RowButton>
        {open ? (
          <div className="flex shrink-0 items-center">
            <IconButton small icon={StarIcon} filled={message.flagged} label={t('mail.star')} onClick={() => actions.star(message)} />
            {message.draft ? (
              <IconButton small icon={PencilIcon} label={t('mail.draft.edit')} onClick={() => actions.edit(message)} />
            ) : (
              <IconButton small icon={ReplyIcon} label={t('mail.reply')} onClick={() => actions.reply(message, false)} />
            )}
            <Menu
              align="end"
              trigger={<IconButton small icon={MoreHorizontalIcon} label={t('mail.more')} />}
              entries={[
                { id: 'all', label: t('mail.replyAll'), icon: ReplyAllIcon, onSelect: () => actions.reply(message, true) },
                { id: 'forward', label: t('mail.forward'), icon: ForwardIcon, onSelect: () => actions.forward(message) },
                { id: 'source', label: t('mail.original'), icon: FileCodeIcon, onSelect: () => openInTab(`/mail/messages/${mailboxId}/${uid}/source`) },
                { id: 'eml', label: t('mail.original.download'), icon: DownloadIcon, onSelect: () => openInTab(`/mail/messages/${mailboxId}/${uid}/source?download=1`) },
                { id: 'print', label: t('mail.print'), icon: PrinterIcon, onSelect: () => openInTab(`/mail/messages/${mailboxId}/${uid}/print`) },
                { id: 'unread', label: t('mail.markUnread'), icon: MailOpenIcon, onSelect: () => actions.unread(message) },
              ]}
            />
          </div>
        ) : null}
      </header>
      {open ? (
        <div className="flex flex-col gap-3 pl-11">
          {message.cc.length > 0 ? (
            <p className="text-sm text-muted-foreground">
              {t('mail.cc')}: {message.cc.map(personText).join(', ')}
            </p>
          ) : null}
          <Body message={message} />
          <Attachments message={message.message} items={message.attachments} />
        </div>
      ) : null}
    </article>
  )
}
