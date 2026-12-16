import { useReducer } from 'react'
import { LockIcon } from 'lucide-react'
import type { ChatMessage, ChatPerson, ChatRoomDetail } from '@/types/api'
import { chatApi } from '@/http/chat'
import { Empty } from '@/ui/Empty'
import { Button } from '@/ui/Button'
import { notifyError } from '@/ui/hooks/snackbar'
import { useWhenVisible } from '@/ui/hooks/useWhenVisible'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/ui/shadcn/tabs'
import { chatActions } from './actions'
import { ChatCall } from './ChatCall'
import { ChatHeader } from './ChatHeader'
import { Composer } from './Composer'
import { ChatContext, type MessageContext } from './context'
import { DetailsPanel } from './DetailsPanel'
import type { ChatTranslator } from './messages'
import { ROOM_START, roomReducer } from './model/roomState'
import { targetIn } from './model/target'
import { ThreadPanel } from './ThreadPanel'
import { Timeline } from './Timeline'

type Props = { room: ChatRoomDetail; unread: number; invited: boolean; people: ChatPerson[]; t: ChatTranslator }

export function ChatRoom({ room, unread, invited, people, t }: Props) {
  const [{ target, call, panel }, dispatch] = useReducer(roomReducer, ROOM_START)
  const last = room.messages[room.messages.length - 1]
  useWhenVisible(unread > 0 && last !== undefined, last?.id ?? '', () => (last ? chatActions.read(room.id, { eventId: last.id }) : undefined))
  const contextFor = (scope: string | null): MessageContext => ({
    t,
    roomId: room.id,
    members: room.members,
    canSend: room.canSend && !room.encrypted,
    threadRoot: scope,
    onReply: (message: ChatMessage) => dispatch({ type: 'target', target: { mode: 'reply', message, scope } }),
    onEdit: (message: ChatMessage) => dispatch({ type: 'target', target: { mode: 'edit', message, scope } }),
  })
  const start = (video: boolean) => {
    chatApi
      .join(room.id)
      .then((join) => dispatch({ type: 'call', call: { join, video } }))
      .catch(() => notifyError(t('chat.call.failed')))
  }
  const clear = () => dispatch({ type: 'target', target: null })
  const main = targetIn(target, null)
  const body = invited ? (
    <Empty layout="fill"
      icon={LockIcon}
      title={room.name}
      body={t('chat.invitedAs')}
      action={
        <div className="flex gap-2">
          <Button variant="filled" onClick={() => chatActions.join(room.id)}>
            {t('chat.join')}
          </Button>
          <Button variant="text" onClick={() => chatActions.leave(room.id)}>
            {t('chat.decline')}
          </Button>
        </div>
      }
    />
  ) : room.encrypted ? (
    <Empty icon={LockIcon} title={t('chat.encrypted.title')} layout="fill" body={t('chat.encrypted.lead')} />
  ) : call ? (
    <ChatCall join={call.join} video={call.video} t={t} onLeft={() => {
        chatApi.leave(room.id, call.join.identity).catch(() => undefined)
        dispatch({ type: 'call', call: null })
      }} />
  ) : (
    <Timeline room={room} />
  )
  const showComposer = !invited && !room.encrypted && !call
  const side = call ? (
    <aside aria-label={t('chat.call.chat')} className="flex w-column shrink-0 flex-col border-l border-border">
      <h3 className="flex h-toolbar shrink-0 items-center border-b border-border px-4 text-sm font-semibold">{t('chat.call.chat')}</h3>
      <Timeline room={room} />
      <Composer key={main?.message.id ?? 'call'} roomId={room.id} roomName={room.name} members={room.members} t={t} disabled={!room.canSend} reply={main?.mode === 'reply' ? main.message : null} edit={main?.mode === 'edit' ? main.message : null} onClearReply={clear} onClearEdit={clear} />
    </aside>
  ) : room.thread || panel === 'details' ? (
    <aside className="flex w-column shrink-0 flex-col border-l border-border">
      <Tabs value={room.thread ? 'thread' : 'details'} onValueChange={(value) => (value === 'details' ? chatActions.openThread(room.id, null) : undefined)} className="min-h-0 flex-1 gap-0">
        <TabsList className="h-toolbar shrink-0 border-b border-border px-2">
          {room.thread ? <TabsTrigger value="thread">{t('chat.threadTitle')}</TabsTrigger> : null}
          <TabsTrigger value="details">{t('chat.details')}</TabsTrigger>
        </TabsList>
        {room.thread ? (
          <TabsContent value="thread" className="flex min-h-0 flex-1 flex-col data-[state=inactive]:hidden">
            <ThreadPanel thread={room.thread} roomName={room.name} context={contextFor(room.thread.root.id)} target={targetIn(target, room.thread.root.id)} onClear={clear} />
          </TabsContent>
        ) : null}
        <TabsContent value="details" className="flex min-h-0 flex-1 flex-col data-[state=inactive]:hidden">
          <DetailsPanel room={room} people={people} t={t} />
        </TabsContent>
      </Tabs>
    </aside>
  ) : null
  return (
    <ChatContext value={contextFor(null)}>
      <section className="flex min-w-0 flex-1 flex-col">
        <ChatHeader room={room} t={t} inCall={call !== null} detailsOpen={panel === 'details'} onToggleDetails={() => (room.thread ? chatActions.openThread(room.id, null) : dispatch({ type: 'panel' }))} onCall={start} />
        <div className="flex min-h-0 flex-1 flex-col">{body}</div>
        {showComposer ? <Composer key={main?.message.id ?? 'main'} roomId={room.id} roomName={room.name} members={room.members} t={t} disabled={!room.canSend} reply={main?.mode === 'reply' ? main.message : null} edit={main?.mode === 'edit' ? main.message : null} onClearReply={clear} onClearEdit={clear} /> : null}
      </section>
      {side}
    </ChatContext>
  )
}
