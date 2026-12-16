import { Suspense } from 'react'
import type { FileEntry } from '@/types/api'
import { useT } from '@/i18n'
import { Button } from '@/ui/Button'
import { Dialog } from '@/ui/Dialog'
import { Skeleton } from '@/ui/Skeleton'
import { AddPeople } from './AddPeople'
import { AccessList } from './AccessList'
import { AccessSentence } from './AccessSentence'
import { LinkAccess } from './LinkAccess'

type Props = { entry: FileEntry; onClose: () => void }

export default function ShareDialog({ entry, onClose }: Props) {
  const t = useT()
  return (
    <Dialog
      open
      onOpenChange={(open) => (open ? undefined : onClose())}
      title={t('share.title', { name: entry.name })}
      width={560}
      actions={
        <Button variant="filled" onClick={onClose}>
          {t('share.done')}
        </Button>
      }
    >
      <AddPeople entry={entry} />
      <Suspense fallback={<Skeleton height={160} />}>
        <AccessSentence entry={entry} />
        <AccessList entry={entry} />
        <LinkAccess entry={entry} />
      </Suspense>
    </Dialog>
  )
}
