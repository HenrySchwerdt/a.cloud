import { useState } from 'react'
import { useT } from '@/i18n'
import { Button } from '@/ui/Button'
import { Dialog } from '@/ui/Dialog'
import { TextField } from '@/ui/Fields'

type Props = { initial: string; onApply: (alt: string) => void; onClose: () => void }

export function AltDialog({ initial, onApply, onClose }: Props) {
  const t = useT()
  const [typed, setTyped] = useState<string | null>(null)
  const value = typed ?? initial
  return (
    <Dialog
      open
      onOpenChange={(open) => (open ? undefined : onClose())}
      title={t('office.image.alt')}
      width={440}
      actions={
        <>
          <Button variant="text" onClick={onClose}>
            {t('office.common.cancel')}
          </Button>
          <Button variant="filled" onClick={() => onApply(value)}>
            {t('office.common.apply')}
          </Button>
        </>
      }
    >
      <TextField label={t('office.image.alt')} value={value} autoFocus onChange={(event) => setTyped(event.target.value)} onKeyDown={(event) => (event.key === 'Enter' ? onApply(value) : undefined)} />
    </Dialog>
  )
}
