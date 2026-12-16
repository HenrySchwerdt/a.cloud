import { useRef } from 'react'
import type { ChatRoomDetail } from '@/types/api'
import { useInitial } from '@/ui/hooks/useInitial'
import { useMinuteClock } from '@/ui/hooks/useMinuteClock'
import { useStickToBottom } from '@/ui/hooks/useStickToBottom'
import { MessageList } from './MessageList'
import { useMessageContext } from './context'
import { typingText } from './typing'

export function Timeline({ room }: { room: ChatRoomDetail }) {
  const { t } = useMessageContext()
  const ref = useRef<HTMLDivElement>(null)
  const pinned = useInitial(room.firstUnread)
  const now = useMinuteClock()
  const last = room.messages[room.messages.length - 1]
  useStickToBottom(ref, `${room.id}:${last?.id ?? ''}:${room.messages.length}`)
  const typing = typingText(room.typing, t)
  const seen = room.seenBy.length > 0 ? t('chat.seenBy', { names: room.seenBy.join(', ') }) : null
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div ref={ref} aria-label={room.name} role="log" className="scroll-thin min-h-0 flex-1 overflow-y-auto pb-2">
        {room.hasMore ? <p className="px-4 pt-3 text-center text-xs text-subtle">{t('chat.hasMore')}</p> : null}
        <MessageList messages={room.messages} firstUnread={pinned} now={now} />
      </div>
      <div className="flex h-6 shrink-0 items-center justify-between gap-3 px-4 text-xs text-muted-foreground" aria-live="polite">
        <span className="truncate">{typing}</span>
        <span className="truncate">{seen}</span>
      </div>
    </div>
  )
}
