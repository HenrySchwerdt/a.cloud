import { createPortal } from 'react-dom'
import { MessagesSquareIcon } from 'lucide-react'
import type { ChatHome } from '@/types/api'
import { openChatStream } from '@/http/chat'
import { Blank } from '@/ui/Blank'
import { useDebouncedCallback } from '@/ui/hooks/useDebouncedCallback'
import { NAV_SLOT, useSlot } from '@/ui/hooks/slot'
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
  const room = chat.room
  const view = room ? chat.rooms.find((entry) => entry.id === room.id) : undefined
  return (
    <div className="flex h-full min-h-0 bg-background text-foreground">
      {navSlot ? createPortal(<RoomList rooms={chat.rooms} activeId={room?.id ?? null} people={chat.people} notifications={chat.notifications} pushEnabled={chat.pushEnabled} t={t} />, navSlot) : null}
      <main className="flex min-w-0 flex-1">
        {room ? <ChatRoom key={room.id} room={room} unread={view?.unread ?? 0} invited={view?.invited ?? false} people={chat.people} t={t} /> : <Blank icon={MessagesSquareIcon} title={t('chat.empty.title')} body={t('chat.empty.lead')} />}
      </main>
    </div>
  )
}
