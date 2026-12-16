import { Suspense } from 'react'
import { router } from '@inertiajs/react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useFormat, useT, tNow } from '@/i18n'
import { Button } from '@/ui/Button'
import { Dialog } from '@/ui/Dialog'
import { Skeleton } from '@/ui/Skeleton'
import { versionsCache, loaders } from '@/http/resources'
import { useResource } from '@/http/resource'
import { notify } from '@/ui/hooks/snackbar'

type Props = { fileId: number; canRestore: boolean; onClose: () => void; onRestored: () => void }

function Versions({ fileId, canRestore, onRestored }: Props) {
  const t = useT()
  const format = useFormat()
  const versions = useResource(versionsCache, String(fileId), loaders.versions(fileId))
  if (versions.length === 0) return <Typography color="text.secondary">{t('details.versions.none')}</Typography>
  return (
    <Box sx={{ display: 'grid', gap: 0.5 }}>
      {versions.map((version, index) => (
        <Box key={version.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: 40 }}>
          <Box>
            <Typography>{format.dateTime(version.modifiedAt)}</Typography>
            <Typography variant="body2" color="text.secondary">
              {index === 0 ? t('details.versions.current') : format.bytes(version.size)}
            </Typography>
          </Box>
          {index > 0 && canRestore ? (
            <Button
              compact
              onClick={() =>
                router.post(`/versions/${version.id}/restore`, {}, {
                  onSuccess: () => {
                    versionsCache.invalidate(String(fileId))
                    notify(tNow('details.versions.restored'))
                    onRestored()
                  },
                })
              }
            >
              {t('details.versions.restore')}
            </Button>
          ) : null}
        </Box>
      ))}
    </Box>
  )
}

export function VersionsDialog(props: Props) {
  const t = useT()
  return (
    <Dialog
      open
      onOpenChange={(open) => (open ? undefined : props.onClose())}
      title={t('office.versions.title')}
      width={420}
      actions={
        <Button variant="text" onClick={props.onClose}>
          {t('office.common.close')}
        </Button>
      }
    >
      <Suspense fallback={<Skeleton height={120} />}>
        <Versions {...props} />
      </Suspense>
    </Dialog>
  )
}
