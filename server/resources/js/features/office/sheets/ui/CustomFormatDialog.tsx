import { useState } from 'react'
import { Button } from '@/ui/Button'
import { Dialog } from '@/ui/Dialog'
import { TextField } from '@/ui/Fields'
import { useT } from '@/i18n'
import { applyStyle, activeStyle } from '../engine/formatOps'
import { formatNumberValue } from '../engine/numberFormat'
import type { SheetStore } from '../engine/SheetStore'

const SAMPLE = 1234.5678

export function CustomFormatDialog({ store, onClose }: { store: SheetStore; onClose: () => void }) {
  const t = useT()
  const [typed, setTyped] = useState<string | null>(null)
  const code = typed ?? activeStyle(store).numFmt ?? ''
  const preview = code ? formatNumberValue(SAMPLE, code, store.state.locale).text : ''
  const apply = () => {
    applyStyle(store, { numFmt: code.trim() || null })
    onClose()
  }
  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : onClose())} title={t('sheets.fmt.customTitle')} description={t('sheets.fmt.customHelp')} width={420}
      actions={<><Button onClick={onClose}>{t('office.common.cancel')}</Button><Button variant="filled" onClick={apply}>{t('sheets.fmt.apply')}</Button></>}>
      <TextField label={t('sheets.fmt.customCode')} value={code} autoFocus onChange={(event) => setTyped(event.target.value)}
        onKeyDown={(event) => { if (event.key === 'Enter') apply() }} helper={preview ? t('sheets.fmt.preview', { text: preview }) : undefined} />
    </Dialog>
  )
}
