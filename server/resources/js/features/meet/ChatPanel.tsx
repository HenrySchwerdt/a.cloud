import { useState, type KeyboardEvent } from 'react'
import Typography from '@mui/material/Typography'
import type { ChatMessage } from '@/ui/hooks/liveSnapshot'
import { CHAT_MAX_CHARS } from '@/ui/hooks/liveSnapshot'
import { useFormat } from '@/i18n'
import { IconButton } from '@/ui/Button'
import { InlineInput } from '@/ui/kit'
import { linkParts } from './chatText'
import { useMeetT } from './messages'
import { Switch } from '@/ui/Fields'
import styles from './call.module.css'
import chat from './chat.module.css'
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
    <aside className={styles.panel} aria-label={t('meet.chat')}>
      <div className={styles.panelHead}>
        <span>{t('meet.chat.title')}</span>
        <IconButton icon={XIcon} label={t('meet.participants.close')} onClick={onClose} />
      </div>
      <Typography variant="caption" color="text.secondary" sx={{ px: 2, pb: 1 }}>
        {t('meet.chat.ephemeral')}
      </Typography>
      {host ? (
        <div className={chat.chatSetting}>
          <span>{t('meet.chat.allow')}</span>
          <Switch checked={chatOn} onChange={onToggle} label={t('meet.chat.allow')} />
        </div>
      ) : null}
      <ul className={chat.chatList}>
        {messages.map((message) => (
          <li key={message.id} className={chat.chatMessage}>
            <span className={chat.chatMeta}>
              {message.mine ? t('meet.you') : message.name} · {format.dateTime(Math.floor(message.at / 1000))}
            </span>
            <span className={chat.chatText}>
              <Body text={message.text} />
            </span>
          </li>
        ))}
      </ul>
      <div className={chat.chatCompose}>
        {canSend ? (
          <>
            <InlineInput multiline variant="filled" label={t('meet.chat.write')} placeholder={t('meet.chat.write')} value={draft} onChange={(event) => setDraft(event.target.value.slice(0, CHAT_MAX_CHARS))} onKeyDown={keys} />
            <IconButton icon={SendIcon} label={t('meet.chat.send')} onClick={send} />
          </>
        ) : (
          <Typography variant="body2" color="text.secondary">
            {t('meet.chat.off')}
          </Typography>
        )}
      </div>
    </aside>
  )
}
