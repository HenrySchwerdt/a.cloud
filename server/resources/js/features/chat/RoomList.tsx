import { useState } from 'react'
import { PlusIcon } from 'lucide-react'
import type { ChatNotificationView, ChatPerson, ChatRoomView } from '@/types/api'
import { Button } from '@/ui/Button'
import { moveFocus } from '@/ui/hooks/useHotkeys'
import { NavSection, SearchField } from '@/ui/kit'
import type { ChatTranslator } from './messages'
import { NewChatDialog } from './NewChatDialog'
import { Notifications } from './Notifications'
import { RoomRow } from './RoomRow'
import { splitRooms } from './model/rooms'

type Props = { rooms: ChatRoomView[]; activeId: string | null; people: ChatPerson[]; notifications: ChatNotificationView[]; pushEnabled: boolean; t: ChatTranslator }

export function RoomList({ rooms, activeId, people, notifications, pushEnabled, t }: Props) {
  const [query, setQuery] = useState('')
  const [creating, setCreating] = useState(false)
  const { invites, direct, groups } = splitRooms(rooms, query)
  const section = (title: string, list: ChatRoomView[]) =>
    list.length > 0 ? (
      <NavSection title={title}>
        {list.map((room) => (
          <RoomRow key={room.id} room={room} active={room.id === activeId} t={t} />
        ))}
      </NavSection>
    ) : null
  return (
    <nav aria-label={t('chat.title')} className="flex flex-col gap-2" onKeyDown={(event) => (event.key === 'ArrowDown' || event.key === 'ArrowUp') && moveFocus('[data-room]', event.key === 'ArrowDown' ? 1 : -1, '[data-room][aria-current]') ? event.preventDefault() : undefined}>
      <Button variant="outlined" block align="start" icon={PlusIcon} onClick={() => setCreating(true)}>
        {t('chat.new')}
      </Button>
      <Notifications items={notifications} pushEnabled={pushEnabled} t={t} />
      <div>
        <SearchField label={t('chat.search')} placeholder={t('chat.search')} value={query} onChange={setQuery} onClear={() => setQuery('')} clearLabel={t('chat.close')} />
      </div>
      <div className="flex flex-col gap-1">
        {section(t('chat.invites'), invites)}
        {section(t('chat.direct'), direct)}
        {section(t('chat.rooms'), groups)}
        {rooms.length === 0 ? <p className="px-2 py-3 text-sm text-muted-foreground">{t('chat.noRooms')}</p> : null}
      </div>
      <NewChatDialog open={creating} onOpenChange={setCreating} people={people} t={t} />
    </nav>
  )
}
