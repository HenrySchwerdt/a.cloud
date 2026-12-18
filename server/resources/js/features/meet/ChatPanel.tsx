import { useState, type KeyboardEvent } from 'react'
import type { ChatMessage } from '@/ui/hooks/liveSnapshot'
import { CHAT_MAX_CHARS } from '@/ui/hooks/liveSnapshot'
import { useFormat } from '@/i18n'
import { IconButton } from '@/ui/Button'
import { InlineInput } from '@/ui/kit'
import { linkParts } from './chatText'
import { useMeetT } from './messages'
import { Switch } from '@/ui/Fields'
import { useMediaQuery } from '@/ui/hooks/useMediaQuery'
import { ResizablePane } from '@/ui/ResizablePane'
import { PANEL } from './panel'
import { SendIcon, XIcon } from 'lucide-react'

type Props = { messages: ChatMessage[]; canSend: boolean; host: boolean; chatOn: boolean; onToggle: (on: boolean) => void; onSend: (text: string) => void; onClose: () => void }

function Body({ text }: { text: string }) {
  return (
    <>
      {linkParts(text).map((part, index) =>
        part.href ? (
          <a key={index} href={part.href} target="_blank" rel="noopener noreferrer">
            {part.text}
          </a>
        ) : (
          <span key={index}>{part.text}</span>
        ),
      )}
    </>
  )
}

export function ChatPanel({ messages, canSend, host, chatOn, onToggle, onSend, onClose }: Props) {
  const t = useMeetT()
  const narrow = useMediaQuery('(max-width: 767px)')
  const format = useFormat()
  const [draft, setDraft] = useState('')
  const send = () => {
    const text = draft.trim()
    if (!text) return
    onSend(text)
    setDraft('')
  }
  const keys = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return
    event.preventDefault()
    send()
  }
  return (
    <ResizablePane storageKey="meet-panel" side="right" defaultWidth={360} minWidth={280} maxWidth={540} disabled={narrow} className={PANEL} aria-label={t('meet.chat')}>
      <div className="flex items-center justify-between px-4 py-3 text-base">
        <span>{t('meet.chat.title')}</span>
        <IconButton icon={XIcon} label={t('meet.participants.close')} onClick={onClose} />
      </div>
      <p className="px-4 pb-2 text-xs text-muted-foreground">{t('meet.chat.ephemeral')}</p>
      {host ? (
        <div className="flex items-center justify-between gap-2 px-4 pb-2 text-sm">
          <span>{t('meet.chat.allow')}</span>
          <Switch checked={chatOn} onChange={onToggle} label={t('meet.chat.allow')} />
        </div>
      ) : null}
      <ul className="flex flex-1 flex-col gap-3 overflow-y-auto px-4">
        {messages.map((message) => (
          <li key={message.id} className="flex flex-col gap-0.5">
            <span className="text-xs text-muted-foreground">
              {message.mine ? t('meet.you') : message.name} · {format.dateTime(Math.floor(message.at / 1000))}
            </span>
            <span className="text-sm wrap-anywhere whitespace-pre-wrap [&_a]:text-primary">
              <Body text={message.text} />
            </span>
          </li>
        ))}
      </ul>
      <div className="flex items-end gap-1 py-3 pr-3 pl-4">
        {canSend ? (
          <>
            <InlineInput multiline variant="filled" label={t('meet.chat.write')} placeholder={t('meet.chat.write')} value={draft} onChange={(event) => setDraft(event.target.value.slice(0, CHAT_MAX_CHARS))} onKeyDown={keys} />
            <IconButton icon={SendIcon} label={t('meet.chat.send')} onClick={send} />
          </>
        ) : (
          <p className="text-sm text-muted-foreground">{t('meet.chat.off')}</p>
        )}
      </div>
    </ResizablePane>
  )
}
