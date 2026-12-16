import { usePage } from '@inertiajs/react'
import type { MailboxView } from '@/types/api'
import { Button } from '@/ui/Button'
import { NavItem } from '@/ui/NavItem'
import { NavSection } from '@/ui/kit'
import { mailUrl, mailboxLabel } from '../model/nav'
import { useMailT } from '../messages'
import { ArchiveIcon, FileIcon, FlameIcon, FolderIcon, InboxIcon, PenSquareIcon, SendIcon, Trash2Icon } from 'lucide-react'
import type { LucideIcon } from '@/ui/Icon'

const ICONS: Record<string, LucideIcon> = { inbox: InboxIcon, drafts: FileIcon, sent: SendIcon, archive: ArchiveIcon, junk: FlameIcon, trash: Trash2Icon }

export function MailNav({ mailboxes, folder, onCompose, canCompose }: { mailboxes: MailboxView[]; folder: number | null; onCompose: () => void; canCompose: boolean }) {
  const t = useMailT()
  const { url } = usePage()
  const path = new URL(url, 'http://local').pathname
  const system = mailboxes.filter((mailbox) => mailbox.role)
  const custom = mailboxes.filter((mailbox) => !mailbox.role)
  const row = (mailbox: MailboxView) => (
    <NavItem
      key={mailbox.id}
      icon={ICONS[mailbox.role ?? ''] ?? FolderIcon}
      label={mailboxLabel(mailbox, t)}
      href={mailUrl({ folder: mailbox.id, query: '', offset: 0 })}
      active={folder === mailbox.id && path !== '/mail/search'}
      count={mailbox.role === 'drafts' ? mailbox.total : mailbox.unseen}
    />
  )
  return (
    <nav aria-label={t('mail.folders')} className="flex flex-col gap-2">
      <Button variant="filled" icon={PenSquareIcon} block disabled={!canCompose} onClick={onCompose}>
        {t('mail.compose')}
      </Button>
      {canCompose ? null : <p className="px-1 text-sm text-muted-foreground">{t('mail.noAddress')}</p>}
      <NavSection>{system.map(row)}</NavSection>
      {custom.length > 0 ? <NavSection title={t('mail.labels')}>{custom.map(row)}</NavSection> : null}
    </nav>
  )
}
