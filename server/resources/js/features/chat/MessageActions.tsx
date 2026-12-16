import { MessageSquareReplyIcon, MoreHorizontalIcon, PencilIcon, ReplyIcon, Trash2Icon } from 'lucide-react'
import type { ChatMessage } from '@/types/api'
import { IconButton } from '@/ui/Button'
import { EmojiPicker } from '@/ui/EmojiPicker'
import { Menu, type MenuEntry } from '@/ui/Menu'
import { chatActions } from './actions'
import { useMessageContext } from './context'

export function menuEntries(message: ChatMessage, labels: { edit: string; remove: string }, run: { edit: () => void; remove: () => void }): MenuEntry[] {
  if (!message.own || message.redacted) return []
  const editable = message.kind === 'text' || message.kind === 'emote'
  return [
    ...(editable ? [{ id: 'edit', label: labels.edit, icon: PencilIcon, onSelect: run.edit } satisfies MenuEntry] : []),
    { id: 'delete', label: labels.remove, icon: Trash2Icon, danger: true, onSelect: run.remove },
  ]
}

export function MessageActions({ message }: { message: ChatMessage }) {
  const { t, roomId, canSend, threadRoot, onReply, onEdit } = useMessageContext()
  if (message.redacted || message.encrypted || !canSend) return null
  const entries = menuEntries(message, { edit: t('chat.edit'), remove: t('chat.delete') }, { edit: () => onEdit(message), remove: () => chatActions.remove(roomId, message.id) })
  const inThread = threadRoot !== null
  return (
    <div role="toolbar" aria-label={message.senderName} className="absolute -top-3 right-2 hidden items-center rounded-md border border-border bg-background shadow-xs group-focus-within/message:flex group-hover/message:flex">
      <EmojiPicker label={t('chat.react')} small onPick={(key) => chatActions.react(roomId, message.id, { key })} />
      <IconButton small icon={ReplyIcon} label={t('chat.reply')} onClick={() => onReply(message)} />
      {inThread ? null : <IconButton small icon={MessageSquareReplyIcon} label={t('chat.thread')} onClick={() => chatActions.openThread(roomId, message.id)} />}
      {entries.length > 0 ? <Menu align="end" trigger={<IconButton small icon={MoreHorizontalIcon} label={t('chat.more')} />} entries={entries} /> : null}
    </div>
  )
}
