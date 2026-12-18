import { useState } from 'react'
import { createPortal } from 'react-dom'
import { MessagesSquareIcon, PlusIcon } from 'lucide-react'
import type { ChatHome } from '@/types/api'
import { openChatStream } from '@/http/chat'
import { useIntent } from '@/features/connect/light'
import { Empty } from '@/ui/Empty'
import { useAppPrimary } from '@/ui/hooks/appBar'
import { useDebouncedCallback } from '@/ui/hooks/useDebouncedCallback'
import { NAV_SLOT, useSlot } from '@/ui/hooks/slot'
import { focusFirst, moveFocus, useKeyMap } from '@/ui/hooks/useHotkeys'
import { usePendingVisit } from '@/ui/hooks/usePendingVisit'
import { useIsTablet } from '@/ui/hooks/useMediaQuery'
import { useSubscription } from '@/ui/hooks/useSubscription'
import { chatActions } from './actions'
import { ChatRoom } from './ChatRoom'
import { useChatT } from './messages'
import { NewChatDialog } from './NewChatDialog'
import { RoomSkeleton } from './RoomSkeleton'
import { isOpeningOtherRoom } from './model/visit'
import { RoomList } from './RoomList'

export function ChatApp({ chat }: { chat: ChatHome }) {
  const t = useChatT()
  const reload = useDebouncedCallback(() => chatActions.reload(), 250)
  const [online, setOnline] = useState(true)
  const [create, setCreate] = useState<{ open: boolean; members: string[]; nonce: number }>({ open: false, members: [], nonce: 0 })
  const pending = usePendingVisit()
  useSubscription((notify) => openChatStream(notify, setOnline), reload)
  const navSlot = useSlot(NAV_SLOT)
  const narrow = useIsTablet()
  const room = chat.room
  const openNew = (members: string[] = []) => setCreate((prev) => ({ open: true, members, nonce: prev.nonce + 1 }))

  useAppPrimary({ label: t('chat.new'), icon: PlusIcon, run: () => openNew() })
  useIntent('chat', (intent) => {
    const usernames = (intent.people ?? []).map((person) => person.username).filter((name): name is string => Boolean(name))
    if (usernames.length > 0) openNew(usernames)
    else openNew()
  })

  useKeyMap({
    '/': () => focusFirst('nav [role="search"] input'),
    j: () => moveFocus('[data-room]', 1, '[data-room][aria-current]'),
    k: () => moveFocus('[data-room]', -1, '[data-room][aria-current]'),
    Escape: () => (room?.thread ? chatActions.openThread(room.id, null) : undefined),
  })
  const loading = isOpeningOtherRoom(pending, room?.id ?? null)
  const view = room ? chat.rooms.find((entry) => entry.id === room.id) : undefined
  const list = <RoomList rooms={chat.rooms} activeId={room?.id ?? null} notifications={chat.notifications} pushEnabled={chat.pushEnabled} online={online} t={t} onCreate={() => openNew()} />
  const dialog = <NewChatDialog key={create.nonce} open={create.open} onOpenChange={(open) => setCreate((prev) => ({ ...prev, open }))} people={chat.people} initialMembers={create.members} t={t} />
  if (narrow) {
    return (
      <div className="flex h-full min-h-0 bg-background text-foreground">
        {loading ? <RoomSkeleton t={t} /> : room ? <ChatRoom key={room.id} room={room} narrow calls={chat.calls} unread={view?.unread ?? 0} invited={view?.invited ?? false} people={chat.people} t={t} /> : <div className="scroll-thin min-w-0 flex-1 overflow-y-auto p-3">{list}</div>}
        {dialog}
      </div>
    )
  }
  return (
    <div className="flex h-full min-h-0 bg-background text-foreground">
      {navSlot ? createPortal(list, navSlot) : null}
      <main className="flex min-w-0 flex-1">
        {loading ? <RoomSkeleton t={t} /> : room ? <ChatRoom key={room.id} room={room} narrow={false} calls={chat.calls} unread={view?.unread ?? 0} invited={view?.invited ?? false} people={chat.people} t={t} /> : <Empty layout="fill" icon={MessagesSquareIcon} title={t('chat.empty.title')} body={t('chat.empty.lead')} />}
      </main>
      {dialog}
    </div>
  )
}
