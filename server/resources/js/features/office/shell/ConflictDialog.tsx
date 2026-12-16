import { useT, type MessageKey } from '@/i18n'
import { Button } from '@/ui/Button'
import { Dialog } from '@/ui/Dialog'
import type { BlockedReason, SaveStatus } from '../port/types'

const BLOCKED_BODIES: Record<BlockedReason, MessageKey> = { locked: 'office.blocked.locked', viewer: 'office.blocked.viewer', too_large: 'office.blocked.tooLarge', rejected: 'office.blocked.rejected' }

type Props = {
  status: SaveStatus
  onCopy: () => void
  onReload: () => void
  onKeep: () => void
  busy: boolean
  canReload: boolean
}

export function ConflictDialog({ status, onCopy, onReload, onKeep, busy, canReload }: Props) {
  const t = useT()
  if (status.kind !== 'conflict' && status.kind !== 'blocked') return null
  const body = status.kind === 'conflict' ? t('office.conflict.body') : t(BLOCKED_BODIES[status.reason])
  const title = status.kind === 'conflict' ? t('office.conflict.title') : t('office.blocked.title')
  return (
    <Dialog
      open
      onOpenChange={(open) => (open ? undefined : onKeep())}
      title={title}
      description={body}
      width={480}
      actions={
        <>
          <Button variant="text" onClick={onKeep}>
            {t('office.conflict.keep')}
          </Button>
          {status.kind === 'conflict' ? (
            <Button variant="text" onClick={onReload} disabled={busy || !canReload}>
              {t('office.conflict.reload')}
            </Button>
          ) : null}
          <Button variant="filled" onClick={onCopy} disabled={busy}>
            {t('office.conflict.copy')}
          </Button>
        </>
      }
    />
  )
}
