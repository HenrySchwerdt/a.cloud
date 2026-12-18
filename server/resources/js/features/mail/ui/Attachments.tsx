import type { MailAttachmentView, MailRef } from '@/types/api'
import { useFormat } from '@/i18n'
import { Frame } from '@/ui/Box'
import { Button, IconButton } from '@/ui/Button'
import { notify, notifyError } from '@/ui/hooks/snackbar'
import { mailApi } from '../data/mailApi'
import { useMailT } from '../messages'
import { DownloadIcon, FolderInputIcon } from 'lucide-react'

export function attachmentUrl(ref: MailRef, attachment: MailAttachmentView, inline = false): string {
  return `/mail/messages/${ref.mailboxId}/${ref.uid}/attachments/${attachment.index}${inline ? '?inline=1' : ''}`
}

const RASTER = ['image/png', 'image/jpeg', 'image/gif', 'image/webp']

export function Attachments({ message, items }: { message: MailRef; items: MailAttachmentView[] }) {
  const format = useFormat()
  const t = useMailT()
  const save = async (item: MailAttachmentView) => {
    try {
      const saved = await mailApi.saveAttachment(message.mailboxId, message.uid, item.index)
      notify(t('mail.attachment.saved', { name: saved.name, folder: saved.folderName }))
    } catch {
      notifyError(t('mail.error.network'))
    }
  }
  if (items.length === 0) return null
  const pictures = items.filter((item) => RASTER.includes(item.contentType))
  return (
    <div className="flex flex-col gap-2">
      {pictures.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {pictures.slice(0, 4).map((item) => (
            <Frame key={item.index} className="overflow-hidden">
              <a href={attachmentUrl(message, item)} download className="block">
                <img src={attachmentUrl(message, item, true)} alt={item.name} className="size-24 object-cover" loading="lazy" />
              </a>
            </Frame>
          ))}
        </div>
      ) : null}
      <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
        {items.map((item) => (
          <li key={item.index} className="flex list-none items-center">
            <Button variant="outlined" compact href={attachmentUrl(message, item)} download icon={DownloadIcon}>
              <span className="max-w-60 truncate">{item.name}</span>
              <span className="text-xs text-subtle">{format.bytes(item.size)}</span>
            </Button>
            <IconButton small icon={FolderInputIcon} label={t('mail.attachment.save')} onClick={() => void save(item)} />
          </li>
        ))}
      </ul>
    </div>
  )
}
