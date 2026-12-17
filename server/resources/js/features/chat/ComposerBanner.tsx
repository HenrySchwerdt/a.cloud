import { PencilIcon, ReplyIcon, RotateCcwIcon, XIcon } from 'lucide-react'
import type { ChatMedia } from '@/types/api'
import { IconButton } from '@/ui/Button'
import { Icon, type LucideIcon } from '@/ui/Icon'
import { sizeText } from './clock'
import type { ChatTranslator } from './messages'
import type { UploadState } from './model/composerState'

export function Banner({ icon, text, detail, clear, onClear }: { icon: LucideIcon; text: string; detail?: string; clear: string; onClear: () => void }) {
  return (
    <div className="flex h-dense items-center gap-2 border-b border-border px-3 text-sm text-muted-foreground">
      <Icon icon={icon} size={14} />
      <span className="shrink-0 font-medium">{text}</span>
      {detail ? <span className="min-w-0 flex-1 truncate">{detail}</span> : <span className="flex-1" />}
      <IconButton small icon={XIcon} label={clear} onClick={onClear} />
    </div>
  )
}

export const REPLY_ICON = ReplyIcon
export const EDIT_ICON = PencilIcon

export function AttachmentChip({ media, remove, onRemove }: { media: ChatMedia; remove: string; onRemove: () => void }) {
  return (
    <div className="flex h-dense items-center gap-2 border-b border-border px-3 text-sm">
      <span className="min-w-0 truncate font-medium">{media.name}</span>
      <span className="shrink-0 text-xs text-muted-foreground">{sizeText(media.size)}</span>
      <span className="flex-1" />
      <IconButton small icon={XIcon} label={remove} onClick={onRemove} />
    </div>
  )
}

export function UploadChip({ upload, t, onRetry, onRemove }: { upload: UploadState; t: ChatTranslator; onRetry: () => void; onRemove: () => void }) {
  const name = upload.file?.name ?? ''
  const failed = upload.status === 'failed'
  return (
    <div role={failed ? 'alert' : 'status'} className="flex h-dense items-center gap-2 border-b border-border px-3 text-sm">
      <span className={failed ? 'min-w-0 truncate text-destructive' : 'min-w-0 truncate text-muted-foreground'}>{failed ? t('chat.upload.failed', { name }) : t('chat.upload.progress', { name, percent: upload.percent })}</span>
      <span className="flex-1" />
      {failed ? <IconButton small icon={RotateCcwIcon} label={t('chat.upload.retry')} onClick={onRetry} /> : null}
      <IconButton small icon={XIcon} label={t('chat.upload.cancel')} onClick={onRemove} />
    </div>
  )
}
