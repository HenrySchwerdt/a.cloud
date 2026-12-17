import { useT } from '@/i18n'
import { Dialog } from '@/ui/Dialog'
import { ColorPicker } from '@/ui/kit'

type Props = { value: string | null; onPick: (color: string | null) => void; onClose: () => void }

export function BackgroundDialog({ value, onPick, onClose }: Props) {
  const t = useT()
  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : onClose())} title={t('slides.cmd.background')} width={320}>
      <ColorPicker value={value} resetLabel={t('office.color.reset')} documentLabel={t('office.color.document')} customLabel={t('office.color.custom')} addLabel={t('office.color.add')} onPick={(color) => { onPick(color); onClose() }} />
    </Dialog>
  )
}
