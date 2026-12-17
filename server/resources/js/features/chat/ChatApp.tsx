import { createPortal } from 'react-dom'
import { MessagesSquareIcon } from 'lucide-react'
import type { ChatHome } from '@/types/api'
import { openChatStream } from '@/http/chat'
import { Empty } from '@/ui/Empty'
import { useDebouncedCallback } from '@/ui/hooks/useDebouncedCallback'
import { NAV_SLOT, useSlot } from '@/ui/hooks/slot'
import { focusFirst, moveFocus, useKeyMap } from '@/ui/hooks/useHotkeys'
import { useIsTablet } from '@/ui/hooks/useMediaQuery'
import { useSubscription } from '@/ui/hooks/useSubscription'
import { chatActions } from './actions'
import { ChatRoom } from './ChatRoom'
import { useChatT } from './messages'
import { RoomList } from './RoomList'

export function ChatApp({ chat }: { chat: ChatHome }) {
  const t = useChatT()
  const reload = useDebouncedCallback(() => chatActions.reload(), 250)
  useSubscription(openChatStream, reload)
  const navSlot = useSlot(NAV_SLOT)
  const narrow = useIsTablet()
  const room = chat.room
  useKeyMap({
    '/': () => focusFirst('nav [role="search"] input'),
    j: () => moveFocus('[data-room]', 1, '[data-room][aria-current]'),
    k: () => moveFocus('[data-room]', -1, '[data-room][aria-current]'),
    Escape: () => (room?.thread ? chatActions.openThread(room.id, null) : undefined),
  })
  const view = room ? chat.rooms.find((entry) => entry.id === room.id) : undefined
  const list = <RoomList rooms={chat.rooms} activeId={room?.id ?? null} people={chat.people} notifications={chat.notifications} pushEnabled={chat.pushEnabled} t={t} />
  if (narrow) {
    return (
      <div className="flex h-full min-h-0 bg-background text-foreground">
        {room ? <ChatRoom key={room.id} room={room} narrow unread={view?.unread ?? 0} invited={view?.invited ?? false} people={chat.people} t={t} /> : <div className="scroll-thin min-w-0 flex-1 overflow-y-auto p-3">{list}</div>}
      </div>
    )
  }
  return (
    <div className="flex h-full min-h-0 bg-background text-foreground">
      {navSlot ? createPortal(list, navSlot) : null}
      <main className="flex min-w-0 flex-1">
        {room ? <ChatRoom key={room.id} room={room} narrow={false} unread={view?.unread ?? 0} invited={view?.invited ?? false} people={chat.people} t={t} /> : <Empty layout="fill" icon={MessagesSquareIcon} title={t('chat.empty.title')} body={t('chat.empty.lead')} />}
      </main>
    </div>
  )
}
