import { useState } from 'react'
import { LogOutIcon, UserPlusIcon } from 'lucide-react'
import type { ChatPerson, ChatRoomDetail } from '@/types/api'
import { Avatar } from '@/ui/Avatar'
import { Button } from '@/ui/Button'
import { Dialog, DialogActions } from '@/ui/Dialog'
import { Tag } from '@/ui/kit'
import { chatActions } from './actions'
import { InviteDialog } from './InviteDialog'
import type { ChatTranslator } from './messages'

type Props = { room: ChatRoomDetail; people: ChatPerson[]; t: ChatTranslator }

export function DetailsPanel({ room, people, t }: Props) {
  const [inviting, setInviting] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const members = room.members.filter((member) => member.membership === 'join' || member.membership === 'invite')
  const direct = room.kind === 'dm'
  return (
    <div className="scroll-thin flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4">
      {room.topic !== '' ? (
        <section>
          <h3 className="mb-1 text-xs font-medium text-subtle">{t('chat.topicLabel')}</h3>
          <p className="text-base whitespace-pre-wrap">{room.topic}</p>
        </section>
      ) : null}
      <section className="flex flex-col gap-1">
        <div className="flex h-dense items-center">
          <h3 className="flex-1 text-xs font-medium text-subtle">
            {t('chat.members')} · {members.length}
          </h3>
          {room.canInvite && !direct ? (
            <Button variant="text" compact icon={UserPlusIcon} onClick={() => setInviting(true)}>
              {t('chat.invite')}
            </Button>
          ) : null}
        </div>
        <ul>
          {members.map((member) => (
            <li key={member.userId} className="flex h-row items-center gap-2">
              <Avatar name={member.name} size={20} />
              <span className="min-w-0 flex-1 truncate text-base">{member.name}</span>
              {member.membership === 'invite' ? <Tag>{t('chat.invites')}</Tag> : !direct && member.power >= 50 ? <Tag strong>{member.power >= 100 ? 'Admin' : 'Mod'}</Tag> : null}
            </li>
          ))}
        </ul>
      </section>
      <Button variant="quiet" className="-ml-2 justify-start self-start text-destructive hover:text-destructive" icon={LogOutIcon} onClick={() => setLeaving(true)}>
        {t('chat.leave')}
      </Button>
      <InviteDialog open={inviting} onOpenChange={setInviting} room={room} people={people} t={t} />
      <Dialog
        open={leaving}
        onOpenChange={setLeaving}
        title={t('chat.leaveConfirm')}
        closeLabel={t('chat.close')}
        actions={
          <DialogActions>
            <Button variant="text" onClick={() => setLeaving(false)}>
              {t('chat.cancel')}
            </Button>
            <Button variant="danger" onClick={() => chatActions.leave(room.id)}>
              {t('chat.leave')}
            </Button>
          </DialogActions>
        }
      />
    </div>
  )
}
