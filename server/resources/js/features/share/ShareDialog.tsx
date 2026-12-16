import type { FileEntry } from '@/types/api'
import { useT } from '@/i18n'
import { Button } from '@/ui/Button'
import { Dialog } from '@/ui/Dialog'
import { AddPeople } from './AddPeople'
import { AccessList } from './AccessList'
import { LinkAccess } from './LinkAccess'
import { CopyLink } from './CopyLink'
import { useShareList } from './useShareList'

type Props = { entry: FileEntry; onClose: () => void }

export default function ShareDialog({ entry, onClose }: Props) {
  const t = useT()
  const list = useShareList(entry.id)
  return (
    <Dialog
      open
      onOpenChange={(open) => (open ? undefined : onClose())}
      title={t('share.title', { name: entry.name })}
      width={560}
      actions={
        <div className="flex w-full items-center">
          <CopyLink entry={entry} list={list} />
          <div className="flex-1" />
          <Button variant="filled" onClick={onClose}>
            {t('share.done')}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        <AddPeople entry={entry} list={list} />
        {list.loaded ? (
          <>
            <AccessList entry={entry} list={list} />
            <LinkAccess entry={entry} list={list} />
          </>
        ) : (
          <p className="py-4 text-sm text-muted-foreground">{t('common.loading')}</p>
        )}
      </div>
    </Dialog>
  )
}
