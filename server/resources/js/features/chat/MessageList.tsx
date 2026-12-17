import type { ChatMessage } from '@/types/api'
import { dayText } from './clock'
import { useMessageContext } from './context'
import { MessageGroupView } from './Message'
import { groupMessages } from './model/group'

export function Divider({ label, tone }: { label: string; tone: 'day' | 'unread' }) {
  return (
    <div role="separator" data-unread={tone === 'unread' || undefined} aria-label={label} className="flex items-center gap-3 px-4 pt-3 text-xs">
      <span className="h-px flex-1 bg-border" />
      <span className={tone === 'unread' ? 'font-medium text-primary' : 'text-subtle'}>{label}</span>
      <span className="h-px flex-1 bg-border" />
    </div>
  )
}

export function MessageList({ messages, firstUnread, now }: { messages: readonly ChatMessage[]; firstUnread: string | null; now: number }) {
  const { t } = useMessageContext()
  return (
    <>
      {groupMessages(messages, firstUnread).map((item) => {
        if (item.kind === 'day') return <Divider key={item.key} tone="day" label={dayText(item.at, now, t)} />
        if (item.kind === 'unread') return <Divider key={item.key} tone="unread" label={t('chat.unread')} />
        return <MessageGroupView key={item.key} group={item} />
      })}
    </>
  )
}
