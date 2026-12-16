import { Suspense } from 'react'
import { router } from '@inertiajs/react'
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
  if (versions.length === 0) return <p className="text-base text-muted-foreground">{t('details.versions.none')}</p>
  return (
    <div className="grid">
      {versions.map((version, index) => (
        <div key={version.id} className="flex min-h-row items-center justify-between border-b border-border last:border-b-0">
          <div>
            <p className="text-base">{format.dateTime(version.modifiedAt)}</p>
            <p className="text-sm text-muted-foreground">{index === 0 ? t('details.versions.current') : format.bytes(version.size)}</p>
          </div>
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
        </div>
      ))}
    </div>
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
