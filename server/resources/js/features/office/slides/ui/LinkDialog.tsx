import { useState } from 'react'
import { useT } from '@/i18n'
import { Button } from '@/ui/Button'
import { Dialog } from '@/ui/Dialog'
import { TextField } from '@/ui/Fields'
import { normalizeLink } from '../render/style'

type Props = { onPick: (href: string) => void; onClose: () => void }

export function LinkDialog({ onPick, onClose }: Props) {
  const t = useT()
  const [value, setValue] = useState('')
  const href = normalizeLink(value)
  const submit = () => {
    if (!href) return
    onPick(href)
    onClose()
  }
  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : onClose())} title={t('office.cmd.link')} width={420}
      actions={<><Button variant="text" onClick={onClose}>{t('office.common.cancel')}</Button><Button variant="filled" disabled={!href} onClick={submit}>{t('office.common.apply')}</Button></>}>
      <TextField label={t('slides.link.address')} value={value} onChange={(event) => setValue(event.target.value)} autoFocus onKeyDown={(event) => { if (event.key === 'Enter') submit() }} />
    </Dialog>
  )
}
