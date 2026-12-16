import { HashIcon, InfoIcon, LockIcon, PhoneIcon, VideoIcon } from 'lucide-react'
import type { ChatRoomDetail } from '@/types/api'
import { Avatar } from '@/ui/Avatar'
import { Button, IconButton } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import type { ChatTranslator } from './messages'

type Props = { room: ChatRoomDetail; t: ChatTranslator; inCall: boolean; detailsOpen: boolean; onToggleDetails: () => void; onCall: (video: boolean) => void }

export function ChatHeader({ room, t, inCall, detailsOpen, onToggleDetails, onCall }: Props) {
  const direct = room.kind === 'dm'
  const members = room.members.filter((member) => member.membership === 'join').length
  return (
    <header className="flex h-toolbar shrink-0 items-center gap-2 border-b border-border px-4">
      {direct ? <Avatar name={room.name} size={24} /> : <Icon icon={HashIcon} size={18} className="text-subtle" />}
      <h2 className="min-w-0 truncate text-md font-semibold">{room.name}</h2>
      {room.encrypted ? <Icon icon={LockIcon} size={14} className="shrink-0 text-subtle" /> : null}
      {!direct ? <span className="shrink-0 text-sm text-muted-foreground">{t.plural('chat.members.count', members)}</span> : null}
      <span className="flex-1" />
      {room.call.active && !inCall && room.call.available ? (
        <Button variant="outlined" compact icon={PhoneIcon} onClick={() => onCall(true)}>
          {t('chat.call.active')}
        </Button>
      ) : null}
      {room.call.available ? (
        <>
          <IconButton icon={PhoneIcon} label={t('chat.call.audio')} disabled={inCall} onClick={() => onCall(false)} />
          <IconButton icon={VideoIcon} label={t('chat.call.video')} disabled={inCall} onClick={() => onCall(true)} />
        </>
      ) : null}
      <IconButton icon={InfoIcon} label={t('chat.details')} aria-pressed={detailsOpen} className={detailsOpen ? 'bg-accent' : undefined} onClick={onToggleDetails} />
    </header>
  )
}
