import { useRef, type RefObject } from 'react'
import { IconButton } from '@/ui/Button'
import { FilePicker } from '@/ui/FilePicker'
import { askText } from '@/ui/hooks/prompt'
import { inserted, prefixed, restoreSelection, wrapped, type TextEdit } from '@/ui/hooks/textSelection'
import { useMailT } from '../messages'
import { BoldIcon, ImageIcon, ItalicIcon, LinkIcon, ListIcon, QuoteIcon } from 'lucide-react'

type Props = {
  target: RefObject<HTMLTextAreaElement | null>
  images: number
  onEdit: (edit: TextEdit, picture?: File) => void
}

export function FormatBar({ target, images, onEdit }: Props) {
  const t = useMailT()
  const picker = useRef<HTMLInputElement>(null)
  const apply = (make: (element: HTMLTextAreaElement) => TextEdit, picture?: File) => {
    const element = target.current
    if (!element) return
    const edit = make(element)
    onEdit(edit, picture)
    restoreSelection(element, edit.start, edit.end)
  }
  const link = () => {
    const address = askText(t('mail.format.linkPrompt'), 'https://')
    if (address) apply((element) => wrapped(element, '[', `](${address})`, t('mail.format.linkText')))
  }
  const picture = (list: FileList) => {
    const file = list[0]
    if (file) apply((element) => inserted(element, `![${file.name}](inline:${images + 1})`), file)
  }
  return (
    <div role="toolbar" aria-label={t('mail.format')} className="flex items-center gap-0.5 border-b border-border px-2 py-1">
      <IconButton small icon={BoldIcon} label={t('mail.format.bold')} onClick={() => apply((element) => wrapped(element, '**', '**', t('mail.format.boldText')))} />
      <IconButton small icon={ItalicIcon} label={t('mail.format.italic')} onClick={() => apply((element) => wrapped(element, '*', '*', t('mail.format.italicText')))} />
      <IconButton small icon={LinkIcon} label={t('mail.format.link')} onClick={() => link()} />
      <IconButton small icon={ListIcon} label={t('mail.format.list')} onClick={() => apply((element) => prefixed(element, '- '))} />
      <IconButton small icon={QuoteIcon} label={t('mail.format.quote')} onClick={() => apply((element) => prefixed(element, '> '))} />
      <FilePicker ref={picker} onFiles={picture} accept="image/png,image/jpeg,image/gif,image/webp" />
      <IconButton small icon={ImageIcon} label={t('mail.format.image')} disabled={images >= 10} onClick={() => picker.current?.click()} />
    </div>
  )
}
