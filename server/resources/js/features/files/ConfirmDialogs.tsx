import type { FileEntry } from '@/types/api'
import { useT } from '@/i18n'
import { Button } from '@/ui/Button'
import { Dialog } from '@/ui/Dialog'
import { emptyTrash, purgeEntries } from './fileVisits'

type PurgeProps = { entries: readonly FileEntry[]; onClose: () => void }

export function PurgeDialog({ entries, onClose }: PurgeProps) {
  const t = useT()
  return (
    <Dialog
      open
      onOpenChange={(open) => (open ? undefined : onClose())}
      title={t.plural('files.purge.title', entries.length)}
      description={t('files.purge.body')}
      actions={
        <>
          <Button onClick={onClose}>{t('common.cancel')}</Button>
          <Button
            variant="text"
            onClick={() => {
              purgeEntries(entries)
              onClose()
            }}
          >
            {t('files.action.purge')}
          </Button>
        </>
      }
    />
  )
}

export function EmptyTrashDialog({ onClose }: { onClose: () => void }) {
  const t = useT()
  return (
    <Dialog
      open
      onOpenChange={(open) => (open ? undefined : onClose())}
      title={t('files.emptyTrash.title')}
      description={t('files.emptyTrash.body')}
      actions={
        <>
          <Button onClick={onClose}>{t('common.cancel')}</Button>
          <Button
            onClick={() => {
              emptyTrash()
              onClose()
            }}
          >
            {t('files.emptyTrash.confirm')}
          </Button>
        </>
      }
    />
  )
}
