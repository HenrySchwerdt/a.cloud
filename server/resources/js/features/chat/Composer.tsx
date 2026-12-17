import { useReducer, useRef, useState, type ClipboardEvent, type DragEvent, type KeyboardEvent } from 'react'
import { FolderOpenIcon, PaperclipIcon, SendIcon } from 'lucide-react'
import type { ChatMember, ChatMessage } from '@/types/api'
import { chatApi } from '@/http/chat'
import { AutoTextarea } from '@/ui/AutoTextarea'
import { IconButton } from '@/ui/Button'
import { EmojiPicker } from '@/ui/EmojiPicker'
import { FileMenuButton } from '@/ui/FileMenuButton'
import { FileNodePicker, type PickableFile } from '@/ui/FileNodePicker'
import { httpApi } from '@/http/client'
import { cn } from '@/ui/shadcn/utils'
import { chatActions } from './actions'
import { AttachmentChip, Banner, UploadChip, EDIT_ICON, REPLY_ICON } from './ComposerBanner'
import { ShareFileDialog } from './ShareFileDialog'
import { MentionList } from './MentionList'
import type { ChatTranslator } from './messages'
import { composerReducer, initialComposer } from './model/composerState'
import { canSubmit, keyAction, shouldPing, wrapIndex } from './model/composer'
import { activeMention, filterMembers, insertMention, mentionedIds } from './model/mentions'

async function searchFiles(query: string): Promise<PickableFile[]> {
  return (await httpApi.suggest(query)).entries.filter((entry) => !entry.isDir)
}

type Props = {
  roomId: string
  roomName: string
  placeholder?: string
  members: readonly ChatMember[]
  t: ChatTranslator
  disabled?: boolean
  threadRoot?: string | null
  reply: ChatMessage | null
  edit: ChatMessage | null
  onClearReply: () => void
  onClearEdit: () => void
}

export function Composer({ roomId, roomName, placeholder, members, t, disabled = false, threadRoot = null, reply, edit, onClearReply, onClearEdit }: Props) {
  const pinged = useRef<number | null>(null)
  const [sharing, setSharing] = useState<'closed' | 'search' | PickableFile>('closed')
  const [{ text, caret, active, dismissed, attached, busy, upload: uploading, sendFailed }, dispatch] = useReducer(composerReducer, edit?.body ?? '', initialComposer)
  const mention = dismissed ? null : activeMention(text, caret)
  const suggestions = mention ? filterMembers(members, mention.query) : []
  const showList = mention !== null

  const change = (next: string, position: number) => {
    dispatch({ type: 'type', text: next, caret: position })
    const now = Date.now()
    if (next !== '' && shouldPing(pinged.current, now)) {
      pinged.current = now
      chatApi.typing(roomId, { typing: true }).catch(() => undefined)
    }
  }

  const pick = (member: ChatMember) => {
    if (!mention) return
    const result = insertMention(text, mention, caret, member.name)
    dispatch({ type: 'type', text: result.text, caret: result.caret })
  }

  const submit = () => {
    if (!canSubmit(text, attached?.mediaId ?? null, busy) || disabled) return
    dispatch({ type: 'busy', busy: true })
    const done = {
      onSuccess: () => {
        dispatch({ type: 'sent' })
        pinged.current = null
        onClearReply()
        onClearEdit()
      },
      onError: () => dispatch({ type: 'sendFailed' }),
      onFinish: () => dispatch({ type: 'busy', busy: false }),
    }
    if (edit) {
      chatActions.edit(roomId, edit.id, { body: text.trim() }, done)
      return
    }
    chatApi.typing(roomId, { typing: false }).catch(() => undefined)
    chatActions.send(roomId, { body: text.trim(), replyTo: reply?.id ?? null, threadRoot, mentions: mentionedIds(text, members), mediaId: attached?.mediaId ?? null, txn: crypto.randomUUID() }, done)
  }

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    const action = keyAction({ key: event.key, shiftKey: event.shiftKey, isComposing: event.nativeEvent.isComposing }, showList && suggestions.length > 0)
    if (action === null || action === 'newline') return
    event.preventDefault()
    if (action === 'send') submit()
    if (action === 'pick') {
      const member = suggestions[active]
      if (member) pick(member)
    }
    if (action === 'next' || action === 'previous') dispatch({ type: 'move', active: wrapIndex(active, action === 'next' ? 1 : -1, suggestions.length) })
    if (action === 'close') dispatch({ type: 'dismiss' })
    if (action === 'cancel') {
      onClearReply()
      onClearEdit()
    }
  }

  const upload = (file: File | undefined) => {
    if (!file || disabled) return
    dispatch({ type: 'uploading', file })
    chatApi
      .upload(file, (percent) => dispatch({ type: 'progress', percent }))
      .then((result) => dispatch({ type: 'uploadDone', attached: result }))
      .catch(() => dispatch({ type: 'uploadFailed' }))
  }

  const onPaste = (event: ClipboardEvent) => {
    const file = event.clipboardData.files[0]
    if (file) {
      event.preventDefault()
      upload(file)
    }
  }

  const onDrop = (event: DragEvent) => {
    event.preventDefault()
    upload(event.dataTransfer.files[0])
  }

  return (
    <div className="mb-safe-bottom shrink-0 px-4 pb-4 max-lg:px-2 max-lg:pb-2" onDragOver={(event) => event.preventDefault()} onDrop={onDrop}>
      <div className={cn('relative rounded-lg border border-input bg-background focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/25', disabled && 'bg-muted')}>
        {showList ? <MentionList members={suggestions} active={active} t={t} onPick={pick} /> : null}
        {edit ? <Banner icon={EDIT_ICON} text={t('chat.editing')} clear={t('chat.cancelEdit')} onClear={onClearEdit} /> : null}
        {reply && !edit ? <Banner icon={REPLY_ICON} text={t('chat.replyingTo', { name: reply.senderName })} detail={reply.body} clear={t('chat.cancelReply')} onClear={onClearReply} /> : null}
        {uploading.status !== 'idle' && uploading.file ? <UploadChip upload={uploading} t={t} onRetry={() => upload(uploading.file ?? undefined)} onRemove={() => dispatch({ type: 'uploadRemoved' })} /> : null}
        {attached ? <AttachmentChip media={attached.media} remove={t('chat.removeAttachment')} onRemove={() => dispatch({ type: 'attach', attached: null })} /> : null}
        {sendFailed ? (
          <p role="alert" className="flex items-center gap-1.5 border-b border-border px-3 py-1.5 text-sm text-destructive">
            {t('chat.failedSend')}
          </p>
        ) : null}
        <AutoTextarea
          value={text}
          disabled={disabled}
          aria-label={t('chat.composer.label')}
          placeholder={disabled ? t('chat.composer.disabled') : placeholder ?? t('chat.composer.placeholder', { room: roomName })}
          onChange={(event) => change(event.target.value, event.target.selectionStart)}
          onSelect={(event) => dispatch({ type: 'caret', caret: event.currentTarget.selectionStart })}
          onKeyDown={onKeyDown}
          onPaste={onPaste}
        />
        <div className="flex h-control items-center gap-0.5 px-1">
          <FileMenuButton icon={PaperclipIcon} label={t('chat.files.attach')} uploadLabel={t('chat.files.upload')} extra={[{ id: 'files', label: t('chat.files.from'), icon: FolderOpenIcon, onSelect: () => setSharing('search') }]} disabled={disabled || edit !== null} onPick={upload} />
          <EmojiPicker label={t('chat.emoji')} small onPick={(emoji) => change(`${text}${emoji}`, text.length + emoji.length)} />
          <span className="flex-1" />
          <IconButton small filled icon={SendIcon} label={edit ? t('chat.save') : t('chat.send')} disabled={disabled || uploading.status === 'uploading' || !canSubmit(text, attached?.mediaId ?? null, busy)} onClick={submit} />
        </div>
      </div>
      {sharing === 'search' ? <FileNodePicker title={t('chat.files.share')} placeholder={t('chat.files.search')} emptyText={t('chat.files.none')} search={searchFiles} onPick={setSharing} onClose={() => setSharing('closed')} /> : null}
      {typeof sharing === 'object' ? <ShareFileDialog roomId={roomId} file={sharing} t={t} onClose={() => setSharing('closed')} /> : null}
    </div>
  )
}
