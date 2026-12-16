import { useRef } from 'react'
import type { ChatMessage, ChatThread } from '@/types/api'
import { useStickToBottom } from '@/ui/hooks/useStickToBottom'
import { useMinuteClock } from '@/ui/hooks/useMinuteClock'
import { Composer } from './Composer'
import { ChatContext, type MessageContext } from './context'
import { MessageList } from './MessageList'
import type { Target } from './model/target'

type Props = { thread: ChatThread; roomName: string; context: MessageContext; target: Target | null; onClear: () => void }

export function ThreadPanel({ thread, roomName, context, target, onClear }: Props) {
  const now = useMinuteClock()
  const list = useRef<HTMLDivElement>(null)
  useStickToBottom(list, `${thread.root.id}:${thread.replies.length}`)
  const reply: ChatMessage | null = target?.mode === 'reply' ? target.message : null
  const edit: ChatMessage | null = target?.mode === 'edit' ? target.message : null
  return (
    <ChatContext value={context}>
      <div className="flex min-h-0 flex-1 flex-col">
        <div ref={list} className="scroll-thin min-h-0 flex-1 overflow-y-auto pb-2">
          <MessageList messages={[thread.root, ...thread.replies]} firstUnread={null} now={now} />
        </div>
        <Composer key={edit?.id ?? 'thread'} roomId={context.roomId} roomName={roomName} placeholder={context.t('chat.threadReply')} members={context.members} t={context.t} disabled={!context.canSend} threadRoot={thread.root.id} reply={reply} edit={edit} onClearReply={onClear} onClearEdit={onClear} />
      </div>
    </ChatContext>
  )
}
