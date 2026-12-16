import { PencilIcon, ReplyIcon, XIcon } from 'lucide-react'
import type { ChatMedia } from '@/types/api'
import { IconButton } from '@/ui/Button'
import { Icon, type LucideIcon } from '@/ui/Icon'
import { sizeText } from './clock'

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
