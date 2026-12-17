import { useRef, useState } from 'react'
import { ArrowUpIcon, MessageCircleIcon } from 'lucide-react'
import type { ChatRoomDetail } from '@/types/api'
import { Button } from '@/ui/Button'
import { Empty } from '@/ui/Empty'
import { revealIn, useAbove } from '@/ui/hooks/useAbove'
import { useInitial } from '@/ui/hooks/useInitial'
import { useKeepAnchor } from '@/ui/hooks/useKeepAnchor'
import { useMinuteClock } from '@/ui/hooks/useMinuteClock'
import { useNearTop } from '@/ui/hooks/useNearTop'
import { useStickToBottom } from '@/ui/hooks/useStickToBottom'
import { chatActions } from './actions'
import { JumpDate } from './JumpDate'
import { MessageList } from './MessageList'
import { useMessageContext } from './context'
import { isEmptyRoom } from './model/visit'
import { canLoadEarlier, unreadJump, widerWindow } from './model/history'
import { typingText } from './typing'

export function Timeline({ room }: { room: ChatRoomDetail }) {
  const { t } = useMessageContext()
  const ref = useRef<HTMLDivElement>(null)
  const pinned = useInitial(room.firstUnread)
  const now = useMinuteClock()
  const [loading, setLoading] = useState(false)
  const first = room.messages[0]
  const last = room.messages[room.messages.length - 1]
  const earlier = canLoadEarlier(room.hasMore, room.window)
  useStickToBottom(ref, `${room.id}:${last?.id ?? ''}:${room.messages.length}`)
  useKeepAnchor(ref, `${room.id}:${first?.id ?? ''}`)
  const jump = unreadJump(pinned, room.messages.map((message) => message.id))
  const above = useAbove(ref, jump === 'scroll' ? '[data-unread]' : null, `${room.messages.length}`)
  const loadEarlier = () => {
    if (loading) return
    setLoading(true)
    chatActions.history(room.id, { window: widerWindow(room.window) }, { onFinish: () => setLoading(false) })
  }
  useNearTop(ref, earlier && !loading, loadEarlier)
  const jumpUnread = () => {
    if (jump === 'visit' && pinned) chatActions.history(room.id, { around: pinned })
    else revealIn(ref, '[data-unread]')
  }
  const typing = typingText(room.typing, t)
  const seen = room.seenBy.length > 0 ? t('chat.seenBy', { names: room.seenBy.join(', ') }) : null
  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div className="absolute top-1 right-2 z-10">
        <JumpDate t={t} onJump={(since) => chatActions.history(room.id, { since })} />
      </div>
      {jump === 'visit' || (jump === 'scroll' && above) ? (
        <div className="absolute top-2 left-1/2 z-10 -translate-x-1/2">
          <Button variant="outlined" compact icon={ArrowUpIcon} className="bg-background shadow-xs" onClick={jumpUnread}>
            {t('chat.jumpUnread')}
          </Button>
        </div>
      ) : null}
      <div ref={ref} aria-label={room.name} role="log" className="scroll-thin min-h-0 flex-1 overflow-y-auto pb-2">
        {earlier ? (
          <div className="flex justify-center pt-3">
            <Button variant="outlined" compact disabled={loading} onClick={loadEarlier}>
              {loading ? t('chat.loadingEarlier') : t('chat.loadEarlier')}
            </Button>
          </div>
        ) : room.hasMore ? (
          <p className="px-4 pt-3 text-center text-xs text-subtle">{t('chat.hasMore')}</p>
        ) : null}
        <MessageList messages={room.messages} firstUnread={pinned} now={now} />
        {isEmptyRoom(room.messages) ? (
          <div className="px-4 pt-3">
            <Empty layout="note" icon={MessageCircleIcon} title={t('chat.hello.title')} body={t('chat.hello.body')} />
          </div>
        ) : null}
      </div>
      <div className="flex h-6 shrink-0 items-center justify-between gap-3 px-4 text-xs text-muted-foreground" aria-live="polite">
        <span className="truncate">{typing}</span>
        <span className="truncate">{seen}</span>
      </div>
    </div>
  )
}
