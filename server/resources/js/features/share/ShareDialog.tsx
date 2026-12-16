import { Suspense } from 'react'
import Box from '@mui/material/Box'
import type { FileEntry } from '@/types/api'
import { useT } from '@/i18n'
import { Button } from '@/ui/Button'
import { Dialog } from '@/ui/Dialog'
import { Skeleton } from '@/ui/Skeleton'
import { AddPeople } from './AddPeople'
import { AccessList } from './AccessList'
import { LinkAccess } from './LinkAccess'
import { CopyLink } from './CopyLink'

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
        <Box sx={{ display: 'flex', alignItems: 'center', width: '100%' }}>
          <CopyLink entry={entry} />
          <Box sx={{ flex: 1 }} />
          <Button variant="filled" onClick={onClose}>
            {t('share.done')}
          </Button>
        </Box>
      }
    >
      <AddPeople entry={entry} />
      <Suspense fallback={<Skeleton height={160} />}>
        <AccessList entry={entry} />
        <LinkAccess entry={entry} />
      </Suspense>
    </Dialog>
  )
}
