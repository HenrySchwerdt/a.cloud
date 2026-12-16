import { Button } from '@/ui/Button'
import { Dialog, DialogActions } from '@/ui/Dialog'
import { useMediaPreview, type MediaChoice } from '@/ui/hooks/useMediaPreview'
import { DevicePickers } from './DevicePickers'
import { useMeetT } from './messages'

type Props = { open: boolean; choice: MediaChoice; onChange: (next: MediaChoice) => void; onClose: () => void }

export function DeviceDialog({ open, choice, onChange, onClose }: Props) {
  const t = useMeetT()
  const { devices } = useMediaPreview({ ...choice, micOn: false, camOn: false }, { microphone: t('meet.devices.microphoneN'), camera: t('meet.devices.cameraN'), speaker: t('meet.devices.speakerN') })
  return (
    <Dialog open={open} onOpenChange={(next) => (next ? undefined : onClose())} title={t('meet.devices.title')} closeLabel={t('meet.participants.close')} width={520}>
      <DevicePickers devices={devices} choice={choice} onChange={onChange} />
      <DialogActions>
        <Button variant="text" onClick={onClose}>
          {t('meet.devices.done')}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
